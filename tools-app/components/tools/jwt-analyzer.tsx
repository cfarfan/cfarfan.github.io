import React, { useState, useEffect, useMemo } from 'react';
import { ShieldCheck, ShieldAlert, Clock, KeyRound } from 'lucide-react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { JsonTreeNode } from '../ui/json-tree-node';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { ActionButton } from '../ui/action-button';
import { CopyButton } from '../ui/copy-button';

interface JwtAnalyzerProps {
    tool: Tool;
    onBack: () => void;
}

const CLAIM_HINTS: Record<string, string> = {
    iss: 'Issuer',
    sub: 'Subject',
    aud: 'Audience',
    exp: 'Expiration Time',
    nbf: 'Not Before',
    iat: 'Issued At',
    jti: 'JWT ID',
};

const HMAC_HASH_MAP: Record<string, string> = {
    HS256: 'SHA-256',
    HS384: 'SHA-384',
    HS512: 'SHA-512',
};

const decodeBase64Url = (segment: string): string => {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
};

const encodeBase64Url = (bytes: Uint8Array): string => {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const encodeJsonBase64Url = (obj: unknown): string => {
    return encodeBase64Url(new TextEncoder().encode(JSON.stringify(obj)));
};

const signHmac = async (alg: string, signingInput: string, secret: string, isBase64Secret: boolean): Promise<string> => {
    const hashName = HMAC_HASH_MAP[alg];
    if (!hashName) throw new Error(`Unsupported HMAC algorithm: ${alg}`);

    let keyBytes: Uint8Array;
    if (isBase64Secret) {
        const cleaned = secret.trim().replace(/-/g, '+').replace(/_/g, '/');
        const padded = cleaned + '='.repeat((4 - (cleaned.length % 4)) % 4);
        const bin = atob(padded);
        keyBytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    } else {
        keyBytes = new TextEncoder().encode(secret);
    }

    const key = await crypto.subtle.importKey(
        'raw',
        keyBytes as BufferSource,
        { name: 'HMAC', hash: { name: hashName } },
        false,
        ['sign']
    );
    const sigBuffer = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signingInput));
    return encodeBase64Url(new Uint8Array(sigBuffer));
};

const formatRelativeTime = (diffSeconds: number): string => {
    const abs = Math.abs(diffSeconds);
    const unit =
        abs < 60
            ? `${abs}s`
            : abs < 3600
            ? `${Math.floor(abs / 60)}m`
            : abs < 86400
            ? `${Math.floor(abs / 3600)}h ${Math.floor((abs % 3600) / 60)}m`
            : `${Math.floor(abs / 86400)}d`;
    return diffSeconds >= 0 ? `in ${unit}` : `${unit} ago`;
};

export const JwtAnalyzer: React.FC<JwtAnalyzerProps> = ({ tool, onBack }) => {
    const getStored = (key: string, defaultValue: any) => {
        const stored = localStorage.getItem(`cfarfan-toolkit-utils_${tool.id}_${key}`);
        if (stored === null) return defaultValue;
        try {
            return JSON.parse(stored);
        } catch {
            return stored;
        }
    };

    const [input, setInput] = useState<string>(() => getStored('input', ''));
    const [jwtView, setJwtView] = useState<'raw' | 'explore'>(() => getStored('jwtView', 'raw'));
    const [secret, setSecret] = useState<string>('');
    const [secretIsBase64, setSecretIsBase64] = useState<boolean>(false);
    const [sigStatus, setSigStatus] = useState<'idle' | 'valid' | 'invalid' | 'unsupported'>('idle');

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input`, JSON.stringify(input));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_jwtView`, JSON.stringify(jwtView));
    }, [tool.id, input, jwtView]);

    const cleanedToken = useMemo(() => {
        return input.trim().replace(/^Bearer\s+/i, '').trim();
    }, [input]);

    const parsed = useMemo(() => {
        if (!cleanedToken) return { data: null, parts: null, error: null };
        try {
            const parts = cleanedToken.split('.');
            if (parts.length < 2 || parts.length > 3) {
                throw new Error('JWT must contain 2 or 3 dot-separated Base64URL segments.');
            }
            const header = JSON.parse(decodeBase64Url(parts[0]));
            const payload = JSON.parse(decodeBase64Url(parts[1]));
            const signature = parts[2] || '';
            const nowSec = Math.floor(Date.now() / 1000);

            const expired = typeof payload.exp === 'number' ? payload.exp < nowSec : null;
            const notYetValid = typeof payload.nbf === 'number' ? payload.nbf > nowSec : false;

            const data = {
                header,
                payload,
                meta: {
                    issued_local: typeof payload.iat === 'number' ? new Date(payload.iat * 1000).toLocaleString() : 'N/A',
                    not_before_local: typeof payload.nbf === 'number' ? new Date(payload.nbf * 1000).toLocaleString() : 'N/A',
                    expiry_local: typeof payload.exp === 'number' ? new Date(payload.exp * 1000).toLocaleString() : 'N/A',
                    expired,
                    not_yet_valid: notYetValid,
                    nowSec,
                },
            };
            return { data, parts: { header: parts[0], payload: parts[1], signature }, error: null };
        } catch (e: any) {
            return {
                data: null,
                parts: null,
                error: e?.message || 'Failed to decode JWT. Ensure it is a valid Base64URL token.',
            };
        }
    }, [cleanedToken]);

    const output = useMemo(() => {
        if (!parsed.data) return '';
        const { nowSec: _now, ...cleanMeta } = parsed.data.meta;
        return JSON.stringify(
            { header: parsed.data.header, payload: parsed.data.payload, meta: cleanMeta },
            null,
            2
        );
    }, [parsed.data]);

    // Verify HMAC signature locally via Web Crypto API
    useEffect(() => {
        let cancelled = false;
        const verify = async () => {
            if (!parsed.data || !parsed.parts || !secret) {
                setSigStatus('idle');
                return;
            }
            const alg = String(parsed.data.header?.alg || '').toUpperCase();
            if (!HMAC_HASH_MAP[alg]) {
                setSigStatus('unsupported');
                return;
            }
            if (!parsed.parts.signature) {
                setSigStatus('invalid');
                return;
            }
            try {
                const expected = await signHmac(
                    alg,
                    `${parsed.parts.header}.${parsed.parts.payload}`,
                    secret,
                    secretIsBase64
                );
                if (!cancelled) {
                    setSigStatus(expected === parsed.parts.signature ? 'valid' : 'invalid');
                }
            } catch {
                if (!cancelled) setSigStatus('invalid');
            }
        };
        void verify();
        return () => {
            cancelled = true;
        };
    }, [parsed.data, parsed.parts, secret, secretIsBase64]);

    const generateLocalRandomData = async () => {
        const randomStr = (len = 8) => Math.random().toString(36).substring(2, 2 + len).toUpperCase();
        const now = Math.floor(Date.now() / 1000);
        const headerPart = encodeJsonBase64Url({ alg: 'HS256', typ: 'JWT' });
        const payloadPart = encodeJsonBase64Url({
            sub: randomStr(10),
            name: 'User_' + randomStr(4),
            iss: 'cfarfan.github.io',
            role: 'engineer',
            iat: now,
            exp: now + 3600,
        });
        const demoSecret = 'my-secret-key';
        try {
            const sig = await signHmac('HS256', `${headerPart}.${payloadPart}`, demoSecret, false);
            setInput(`${headerPart}.${payloadPart}.${sig}`);
            setSecret(demoSecret);
            setSecretIsBase64(false);
        } catch {
            setInput(`${headerPart}.${payloadPart}.${randomStr(32).toLowerCase()}`);
        }
    };

    const handleDownload = () => {
        if (!output) return;
        const blob = new Blob([output], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `output_${tool.id}_${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const alg = String(parsed.data?.header?.alg || '').toUpperCase();
    const isHmac = Boolean(HMAC_HASH_MAP[alg]);

    return (
        <ToolLayout tool={tool} onBack={onBack}>
            <ToolLayout.Input
                title="ENCODED_TOKEN"
                error={parsed.error}
                actions={
                    <div className="flex gap-2">
                        {input && (
                            <ActionButton onClick={() => { setInput(''); setSecret(''); }} variant="small">
                                Clear
                            </ActionButton>
                        )}
                        <ActionButton onClick={() => void generateLocalRandomData()} variant="small">
                            Load_Example
                        </ActionButton>
                    </div>
                }
            >
                <div className="space-y-5">
                    <div className="space-y-2">
                        <Input
                            multiline
                            className="h-36 font-mono text-xs"
                            placeholder="Paste JWT (with or without 'Bearer ' prefix)..."
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                        />
                        {parsed.parts && (
                            <div className="p-3 rounded-xl border border-current/20 font-mono text-[11px] break-all leading-relaxed bg-black/20">
                                <span className="text-rose-400">{parsed.parts.header}</span>
                                <span className="opacity-40">.</span>
                                <span className="text-sky-400">{parsed.parts.payload}</span>
                                {parsed.parts.signature && (
                                    <>
                                        <span className="opacity-40">.</span>
                                        <span className="text-emerald-400">{parsed.parts.signature}</span>
                                    </>
                                )}
                                <div className="flex gap-3 mt-2 pt-2 border-t border-current/10 text-[9px] uppercase tracking-widest">
                                    <span className="text-rose-400">● Header</span>
                                    <span className="text-sky-400">● Payload</span>
                                    <span className="text-emerald-400">● Signature</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Local Signature Verification */}
                    <div className="rounded-xl border border-current/20 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <Label className="!mb-0 inline-flex items-center gap-1.5">
                                <KeyRound size={12} /> VERIFY_SIGNATURE ({alg || 'HMAC'})
                            </Label>
                            <label className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase cursor-pointer opacity-75">
                                <input
                                    type="checkbox"
                                    checked={secretIsBase64}
                                    onChange={(e) => setSecretIsBase64(e.target.checked)}
                                    className="accent-[var(--hero)]"
                                />
                                Base64 Secret
                            </label>
                        </div>

                        <Input
                            placeholder={
                                isHmac || !alg
                                    ? 'Enter HMAC secret to verify locally (never leaves browser)...'
                                    : `${alg} verification requires public key (HMAC HS256/384/512 supported)`
                            }
                            value={secret}
                            onChange={(e) => setSecret(e.target.value)}
                            disabled={Boolean(alg && !isHmac)}
                        />

                        {sigStatus === 'valid' && (
                            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/15 text-emerald-400 font-mono text-xs font-bold">
                                <ShieldCheck size={15} /> SIGNATURE VERIFIED ({alg})
                            </div>
                        )}
                        {sigStatus === 'invalid' && (
                            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-rose-500/15 text-rose-400 font-mono text-xs font-bold">
                                <ShieldAlert size={15} /> INVALID SIGNATURE
                            </div>
                        )}
                        {sigStatus === 'unsupported' && (
                            <div className="font-mono text-[11px] opacity-65">
                                Asymmetric algorithm ({alg}) — header & payload decoded, local secret check applies to HS256/HS384/HS512.
                            </div>
                        )}
                    </div>
                </div>
            </ToolLayout.Input>

            <ToolLayout.Output
                isEmpty={!output}
                title={jwtView === 'explore' ? 'NODE_EXPLORER' : 'DECODED_CLAIMS'}
                actions={
                    output ? (
                        <div className="flex flex-wrap gap-2 items-center">
                            <div className="flex border border-current rounded-md overflow-hidden">
                                {(['raw', 'explore'] as const).map((view) => (
                                    <button
                                        key={view}
                                        type="button"
                                        onClick={() => setJwtView(view)}
                                        className={`font-mono text-[9px] font-black px-2 py-1 transition-all border-r last:border-r-0 border-current uppercase ${
                                            jwtView === view
                                                ? 'bg-[var(--hero)] text-[var(--hero-ink)]'
                                                : 'opacity-50 hover:opacity-100'
                                        }`}
                                    >
                                        {view}
                                    </button>
                                ))}
                            </div>
                            <CopyButton text={output} />
                            <ActionButton variant="small" onClick={handleDownload}>
                                DL
                            </ActionButton>
                        </div>
                    ) : undefined
                }
            >
                {parsed.data && (
                    <div className="space-y-4">
                        {/* Timing / Status Banner */}
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                            {parsed.data.meta.expired === true && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-400 font-bold">
                                    <Clock size={12} /> EXPIRED ({formatRelativeTime(parsed.data.payload.exp - parsed.data.meta.nowSec)})
                                </span>
                            )}
                            {parsed.data.meta.expired === false && !parsed.data.meta.not_yet_valid && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 font-bold">
                                    <Clock size={12} /> VALID (expires {formatRelativeTime(parsed.data.payload.exp - parsed.data.meta.nowSec)})
                                </span>
                            )}
                            {parsed.data.meta.not_yet_valid && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-bold">
                                    <Clock size={12} /> NOT YET VALID (nbf {formatRelativeTime(parsed.data.payload.nbf - parsed.data.meta.nowSec)})
                                </span>
                            )}
                            {alg && (
                                <span className="px-2 py-1 rounded-lg border border-current/25 opacity-80">
                                    ALG: {alg}
                                </span>
                            )}
                        </div>

                        {/* Standard Claims Quick Table */}
                        {Object.keys(parsed.data.payload || {}).some((k) => k in CLAIM_HINTS) && (
                            <div className="rounded-xl border border-current/20 p-3 space-y-1.5 font-mono text-[11px]">
                                {Object.entries(parsed.data.payload).map(([k, v]) => {
                                    if (!(k in CLAIM_HINTS)) return null;
                                    const isTime = (k === 'exp' || k === 'iat' || k === 'nbf') && typeof v === 'number';
                                    return (
                                        <div key={k} className="flex justify-between gap-3">
                                            <span className="opacity-60">
                                                <strong className="opacity-100">{k}</strong> ({CLAIM_HINTS[k]})
                                            </span>
                                            <span className="truncate text-right">
                                                {isTime ? new Date((v as number) * 1000).toLocaleString() : String(v)}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {jwtView === 'explore' ? (
                            <div className="p-2">
                                <JsonTreeNode name="root" data={JSON.parse(output)} />
                            </div>
                        ) : (
                            <pre className="font-mono text-xs whitespace-pre-wrap leading-relaxed">
                                {output}
                            </pre>
                        )}
                    </div>
                )}
            </ToolLayout.Output>
        </ToolLayout>
    );
};
