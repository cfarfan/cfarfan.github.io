
import { Tool, BlogPost } from '../types';

export const TOOLS_DATA: Tool[] = [
  {
    id: 'json-suite',
    name: 'JSON Suite',
    description: 'All-in-one utility for JSON: Prettify, Minify, Diff, and Visual Exploration.',
    category: 'Software Engineering',
    icon: 'FileCode',
    image: '',
    badge: 'Pro Suite',
    exampleInput: '{"id":1,"name":"test","meta":{"active":true,"tags":["web","dev"]},"timestamp":"2024-01-01T00:00:00Z"}',
    exampleInput2: '{"id":1,"name":"test_modified","meta":{"active":false,"tags":["web","dev","prod"]}}'
  },
  {
    id: 'uuid-gen',
    name: 'ID Generator',
    description: 'Generate high-entropy UUID v4 (random) and v5 (namespace-based) identifiers.',
    category: 'Software Engineering',
    icon: 'Fingerprint',
    image: '',
    badge: 'Updated',
    exampleInput: 'user_session_seed_123'
  },
  {
    id: 'base64',
    name: 'Base64 Suite',
    description: 'Standard encoding and decoding for text and binary assets.',
    category: 'Software Engineering',
    icon: 'Binary',
    image: '',
    exampleInput: 'Hello World: _cfarfan engineering'
  },
  {
    id: 'jwt-analyzer',
    name: 'JWT Inspector',
    description: 'Decode and validate JSON Web Tokens. Inspect header, payload, and expiry.',
    category: 'Software Engineering',
    icon: 'ShieldCheck',
    image: '',
    exampleInput: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'
  },
  {
    id: 'cron-gen',
    name: 'Cron Master',
    description: 'Build complex schedule expressions with human-readable descriptions.',
    category: 'Software Engineering',
    icon: 'Clock',
    image: '',
    exampleInput: '0 12 * * 1-5'
  },
  {
    id: 'image-compressor',
    name: 'Bulk Image Studio',
    description: 'Local-only bulk image compression, visual & aspect cropping, resizing, rotation, filters, and format conversion.',
    category: 'Image Processing',
    icon: 'Minimize2',
    image: '',
    badge: 'Local-Only'
  },
  {
    id: 'regex-playground',
    name: 'Regex Lab',
    description: 'Test patterns against sample data with real-time matching and explanation.',
    category: 'Software Engineering',
    icon: 'SearchCode',
    image: '',
    exampleInput: '(\\d{4})-(\\d{2})-(\\d{2})',
    exampleInput2: 'The event occurred on 2024-10-12 and again on 2025-01-01.'
  },
  {
    id: 'case-transform',
    name: 'Variable Case',
    description: 'Batch convert strings between snake_case, camelCase, kebab-case, and more.',
    category: 'Software Engineering',
    icon: 'Type',
    image: '',
    exampleInput: 'api_user_response_v2'
  },
  {
    id: 'uuid-extractor',
    name: 'UUID Extractor',
    description: 'Extract, deduplicate, and format UUIDs from any text payload.',
    category: 'Utilities',
    icon: 'Filter',
    image: '',
    exampleInput: 'Log entry: 550e8400-e29b-41d4-a716-446655440000 connected.'
  },
  {
    id: 'latency-visualizer',
    name: 'Latency Visualizer',
    description: 'Flamegraph viewer for profiler output (folded stacks, speedscope, .cpuprofile) or a hand-written latency tree.',
    category: 'Utilities',
    icon: 'BarChart',
    image: '',
    exampleInput: '{ "name": "Total", "value": 100 }'
  },
  {
    id: 'mermaid-editor',
    name: 'Mermaid Editor',
    description: 'Write Mermaid and watch the diagram update live. Templates, zoom, and SVG or PNG export.',
    category: 'Software Engineering',
    icon: 'Workflow',
    image: '',
    badge: 'New'
  }
];

export const BLOG_POSTS: BlogPost[] = [
  {
    id: 'modern-tooling-2024',
    title: 'Modern Tooling for Frontend Engineers',
    excerpt: 'Exploring why the browser has become the ultimate IDE for utility tools.',
    date: 'Oct 12, 2024',
    author: 'Alex Dev',
    readTime: '5 min',
    image: '',
    content: `
# Modern Tooling for Frontend Engineers

In the fast-paced world of web development, our browser is no longer just a viewer; it's a full-fledged workstation. 

### The Rise of Local-First Utilities
Gone are the days when you'd need to install a heavy CLI tool just to format some JSON or compress an image. With technologies like WebAssembly (WASM) and specialized Web Workers, we can now perform intensive image processing and complex code transformations directly on the client side.

### Why Privacy Matters
Many online tools send your data to a server. For developers handling sensitive JWTs or proprietary JSON structures, that's a security risk. The future of dev tools is **local-first**.

- **Security:** Data stays in your browser.
- **Speed:** No network latency.
- **Reliability:** Works offline.

Stay tuned as we build more of these into cfarfan toolkit utils!
    `
  }
];
