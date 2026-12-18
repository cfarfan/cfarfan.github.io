/**
 * Turns pasted or dropped profiler output into one flame tree. Supported inputs:
 * a hand-written latency tree, folded stacks, speedscope JSON and Chrome/V8 .cpuprofile.
 */

export type ProfileUnit = 'ms' | 'samples' | 'bytes';
export type ProfileFormat = 'tree' | 'folded' | 'speedscope' | 'cpuprofile';

export interface FlameNode {
  id: string;
  name: string;
  /** Inclusive: own time plus every descendant's. */
  value: number;
  selfTime: number;
  children?: FlameNode[];
}

export interface ParsedProfile {
  root: FlameNode;
  unit: ProfileUnit;
  format: ProfileFormat;
  nodeCount: number;
  note?: string;
}

export const FORMAT_LABELS: Record<ProfileFormat, string> = {
  tree: 'Latency tree (JSON)',
  folded: 'Folded stacks',
  speedscope: 'speedscope',
  cpuprofile: 'Chrome .cpuprofile',
};

interface RawTreeNode {
  name?: unknown;
  value?: unknown;
  children?: unknown;
}

interface Trie {
  name: string;
  self: number;
  children: Map<string, Trie>;
}

const newTrie = (name: string): Trie => ({ name, self: 0, children: new Map() });

const addStack = (root: Trie, frames: string[], weight: number) => {
  let node = root;
  for (const frame of frames) {
    let next = node.children.get(frame);
    if (!next) {
      next = newTrie(frame);
      node.children.set(frame, next);
    }
    node = next;
  }
  node.self += weight;
};

/** Ids are a running counter: path-style ids grow with stack depth and real profiles are deep. */
const makeIds = () => {
  let next = 0;
  return { take: () => String(next++), count: () => next };
};

const finalizeTrie = (trie: Trie, ids: ReturnType<typeof makeIds>): FlameNode => {
  const id = ids.take();
  const children = [...trie.children.values()]
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map((child) => finalizeTrie(child, ids));
  const value = trie.self + children.reduce((sum, child) => sum + child.value, 0);
  return { id, name: trie.name, value, selfTime: trie.self, children: children.length ? children : undefined };
};

const fromTrie = (
  trie: Trie,
  unit: ProfileUnit,
  format: ProfileFormat,
  note?: string
): ParsedProfile => {
  const ids = makeIds();
  const root = finalizeTrie(trie, ids);
  if (root.value <= 0) throw new Error('The profile has no samples.');
  return { root, unit, format, nodeCount: ids.count(), note };
};

// ---- Hand-written latency tree: { name, value, children } -------------------------------------

const parseTree = (raw: RawTreeNode): ParsedProfile => {
  const ids = makeIds();
  const build = (node: RawTreeNode): FlameNode => {
    const id = ids.take();
    const children = Array.isArray(node.children)
      ? node.children.map((child) => build((child ?? {}) as RawTreeNode))
      : undefined;
    const childrenSum = children ? children.reduce((sum, child) => sum + child.value, 0) : 0;
    const own = typeof node.value === 'number' && Number.isFinite(node.value) ? node.value : undefined;
    const value = own ?? childrenSum;
    return {
      id,
      name: String(node.name ?? 'Unnamed'),
      value,
      selfTime: Math.max(0, value - childrenSum),
      children,
    };
  };
  const root = build(raw);
  return { root, unit: 'ms', format: 'tree', nodeCount: ids.count() };
};

// ---- Folded stacks: "main;handler;db.query 120" -----------------------------------------------

const FOLDED_LINE = /\S\s+\d+(\.\d+)?\s*$/;

const looksFolded = (text: string) => {
  const first = text.split('\n').find((line) => line.trim() && !line.startsWith('#'));
  return first !== undefined && FOLDED_LINE.test(first);
};

const parseFolded = (text: string): ParsedProfile => {
  const root = newTrie('all');
  let skipped = 0;
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const split = line.lastIndexOf(' ');
    const count = Number(line.slice(split + 1));
    if (split <= 0 || !Number.isFinite(count) || count < 0) {
      skipped++;
      continue;
    }
    addStack(root, line.slice(0, split).trim().split(';'), count);
  }
  return fromTrie(root, 'samples', 'folded', skipped ? `${skipped} unreadable line(s) skipped` : undefined);
};

// ---- speedscope ------------------------------------------------------------------------------

const TIME_TO_MS: Record<string, number> = {
  nanoseconds: 1e-6,
  microseconds: 1e-3,
  milliseconds: 1,
  seconds: 1e3,
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const parseSpeedscope = (file: any): ParsedProfile => {
  const frames: string[] = (file.shared?.frames ?? []).map((f: any) => String(f?.name ?? '(unknown)'));
  const profiles: any[] = Array.isArray(file.profiles) ? file.profiles : [];
  if (!profiles.length) throw new Error('This speedscope file contains no profiles.');
  const index = Number.isInteger(file.activeProfileIndex) && profiles[file.activeProfileIndex] ? file.activeProfileIndex : 0;
  const profile = profiles[index];

  const isTime = profile.unit in TIME_TO_MS;
  const scale = isTime ? TIME_TO_MS[profile.unit] : 1;
  const unit: ProfileUnit = isTime ? 'ms' : profile.unit === 'bytes' ? 'bytes' : 'samples';
  const root = newTrie(String(profile.name || 'all'));
  const nameOf = (i: number) => frames[i] ?? '(unknown)';

  if (profile.type === 'sampled') {
    (profile.samples ?? []).forEach((stack: number[], i: number) => {
      const weight = Number(profile.weights?.[i] ?? 1);
      if (weight > 0) addStack(root, stack.map(nameOf), weight * scale);
    });
  } else if (profile.type === 'evented') {
    const stack: number[] = [];
    let last = Number(profile.startValue ?? profile.events?.[0]?.at ?? 0);
    for (const event of profile.events ?? []) {
      const elapsed = Number(event.at) - last;
      if (elapsed > 0 && stack.length) addStack(root, stack.map(nameOf), elapsed * scale);
      last = Number(event.at);
      if (event.type === 'O') stack.push(event.frame);
      else stack.pop();
    }
  } else {
    throw new Error(`Unsupported speedscope profile type "${profile.type}".`);
  }

  const note = profiles.length > 1 ? `Showing profile ${index + 1} of ${profiles.length}` : undefined;
  return fromTrie(root, unit, 'speedscope', note);
};

// ---- Chrome / V8 .cpuprofile -----------------------------------------------------------------

const parseCpuProfile = (file: any): ParsedProfile => {
  const nodes: any[] = file.nodes;
  const byId = new Map<number, any>(nodes.map((n) => [n.id, n]));
  const childIds = new Map<number, number[]>();
  const isChild = new Set<number>();
  for (const node of nodes) {
    const kids: number[] = Array.isArray(node.children) ? node.children : [];
    if (kids.length) childIds.set(node.id, kids);
    kids.forEach((k) => isChild.add(k));
    // Older exports link upwards with `parent` instead.
    if (typeof node.parent === 'number') {
      childIds.set(node.parent, [...(childIds.get(node.parent) ?? []), node.id]);
      isChild.add(node.id);
    }
  }

  const self = new Map<number, number>();
  const timed =
    Array.isArray(file.samples) && Array.isArray(file.timeDeltas) && file.samples.length === file.timeDeltas.length;
  if (timed) {
    // timeDeltas are microseconds between samples.
    file.samples.forEach((id: number, i: number) => {
      const delta = Math.max(0, Number(file.timeDeltas[i]) || 0) / 1000;
      self.set(id, (self.get(id) ?? 0) + delta);
    });
  } else {
    nodes.forEach((n) => self.set(n.id, Number(n.hitCount) || 0));
  }

  const ids = makeIds();
  const build = (raw: any): FlameNode => {
    const id = ids.take();
    const children = (childIds.get(raw.id) ?? [])
      .map((childId) => byId.get(childId))
      .filter(Boolean)
      .map(build);
    const selfTime = self.get(raw.id) ?? 0;
    const value = selfTime + children.reduce((sum, child) => sum + child.value, 0);
    const name = String(raw.callFrame?.functionName || raw.functionName || '(anonymous)');
    return { id, name, value, selfTime, children: children.length ? children : undefined };
  };

  const rootRaw = nodes.find((n) => !isChild.has(n.id)) ?? nodes[0];
  const root = build(rootRaw);
  if (root.value <= 0) throw new Error('The profile has no samples.');
  return { root, unit: timed ? 'ms' : 'samples', format: 'cpuprofile', nodeCount: ids.count() };
};
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---- Entry point -----------------------------------------------------------------------------

const UNRECOGNISED =
  'Not recognised. Paste a JSON latency tree, folded stacks (one "a;b;c 12" per line), speedscope JSON, or a Chrome .cpuprofile.';

export const parseProfile = (text: string): ParsedProfile => {
  const trimmed = text.trim();
  if (!trimmed) throw new Error('Paste a trace or drop a profile file.');

  const jsonLike = trimmed.startsWith('{') || trimmed.startsWith('[');
  if (!jsonLike) {
    if (looksFolded(trimmed)) return parseFolded(trimmed);
    throw new Error(UNRECOGNISED);
  }

  let data: unknown;
  try {
    data = JSON.parse(trimmed);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : 'Invalid JSON');
  }

  if (Array.isArray(data) || (data as { traceEvents?: unknown }).traceEvents) {
    throw new Error(
      'Chrome trace-event files are not supported. Export a .cpuprofile from the Performance panel, or a speedscope file.'
    );
  }
  if (!data || typeof data !== 'object') throw new Error(UNRECOGNISED);

  const obj = data as Record<string, unknown>;
  if (Array.isArray(obj.profiles) && obj.shared) return parseSpeedscope(obj);
  if (Array.isArray(obj.nodes) && obj.nodes.length) return parseCpuProfile(obj);
  return parseTree(obj as RawTreeNode);
};

// ---- Helpers shared by the views -------------------------------------------------------------

export const formatValue = (value: number, unit: ProfileUnit, short = false): string => {
  if (unit === 'ms') {
    if (value >= 1000) return `${+(value / 1000).toFixed(2)}s`;
    return `${+value.toFixed(value < 10 ? 2 : 1)}ms`;
  }
  if (unit === 'bytes') {
    if (value >= 1 << 20) return `${+(value / (1 << 20)).toFixed(1)}MB`;
    if (value >= 1024) return `${+(value / 1024).toFixed(1)}KB`;
    return `${Math.round(value)}B`;
  }
  const count = (+value.toFixed(1)).toLocaleString('en-US');
  return short ? count : `${count} samples`;
};

export interface FunctionStat {
  name: string;
  self: number;
  /** Inclusive time, counted once per stack even when the function recurses. */
  total: number;
  calls: number;
}

/** One row per function name, so a function reached through many call paths is ranked as a whole. */
export const aggregateByName = (root: FlameNode): FunctionStat[] => {
  const stats = new Map<string, FunctionStat>();
  const onStack = new Map<string, number>();
  const visit = (node: FlameNode) => {
    let stat = stats.get(node.name);
    if (!stat) {
      stat = { name: node.name, self: 0, total: 0, calls: 0 };
      stats.set(node.name, stat);
    }
    stat.self += node.selfTime;
    stat.calls += 1;
    const depth = onStack.get(node.name) ?? 0;
    if (depth === 0) stat.total += node.value;
    onStack.set(node.name, depth + 1);
    node.children?.forEach(visit);
    onStack.set(node.name, depth);
  };
  visit(root);
  return [...stats.values()].sort((a, b) => b.self - a.self);
};

export const findNodeById = (root: FlameNode, id: string): FlameNode | null => {
  const pending = [root];
  while (pending.length) {
    const node = pending.pop() as FlameNode;
    if (node.id === id) return node;
    if (node.children) pending.push(...node.children);
  }
  return null;
};
