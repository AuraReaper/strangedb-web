'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, Search, ChevronDown, ChevronRight, Terminal, Server, Key, Database, BookOpen, Code, Cpu } from 'lucide-react';

// Documentation structure with icons
const docsSidebar = [
    {
        title: 'Get Started',
        icon: BookOpen,
        items: [
            { name: 'Installation', id: 'installation' },
            { name: 'Quick Start', id: 'quickstart' },
            { name: 'Configuration', id: 'configuration' },
        ],
    },
    {
        title: 'CLI',
        icon: Terminal,
        items: [
            { name: 'Overview', id: 'cli-overview' },
            { name: 'Key Operations', id: 'cli-operations' },
        ],
    },
    {
        title: 'HTTP API',
        icon: Code,
        items: [
            { name: 'Health', id: 'api-health' },
            { name: 'SET', id: 'api-set' },
            { name: 'GET', id: 'api-get' },
            { name: 'DELETE', id: 'api-delete' },
            { name: 'LIST', id: 'api-list' },
            { name: 'Cluster Status', id: 'api-cluster' },
        ],
    },
    {
        title: 'Concepts',
        icon: Cpu,
        items: [
            { name: 'Consistent Hashing', id: 'consistent-hashing' },
            { name: 'Quorum Replication', id: 'quorum' },
            { name: 'CRDT & LWW', id: 'crdt' },
        ],
    },
];

// Code block component
function CodeBlock({ children, title }: { children: string; title?: string }) {
    return (
        <div className="my-4 rounded-lg overflow-hidden border border-zinc-800">
            {title && (
                <div className="bg-zinc-800/50 px-4 py-2 border-b border-zinc-800">
                    <span className="text-xs text-zinc-400 font-medium">{title}</span>
                </div>
            )}
            <pre className="bg-zinc-900/80 p-4 overflow-x-auto">
                <code className="text-sm text-zinc-300 font-mono">{children}</code>
            </pre>
        </div>
    );
}

// Table component
function Table({ headers, rows }: { headers: string[]; rows: string[][] }) {
    return (
        <div className="my-4 overflow-x-auto rounded-lg border border-zinc-800">
            <table className="w-full text-sm">
                <thead>
                    <tr className="bg-zinc-800/50">
                        {headers.map((h, i) => (
                            <th key={i} className="text-left px-4 py-3 text-xs font-medium text-zinc-400 uppercase tracking-wider">
                                {h}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                    {rows.map((row, i) => (
                        <tr key={i} className="bg-zinc-900/30">
                            {row.map((cell, j) => (
                                <td key={j} className="px-4 py-3 text-zinc-300">
                                    {cell.startsWith('`') && cell.endsWith('`') ? (
                                        <code className="text-violet-400 bg-zinc-800 px-1.5 py-0.5 rounded text-xs">{cell.slice(1, -1)}</code>
                                    ) : cell}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

// Documentation content
const docsContent: Record<string, { title: string; content: React.ReactNode }> = {
    installation: {
        title: 'Installation',
        content: (
            <>
                <p className="text-zinc-400 mb-6">Get StrangeDB running on your machine in minutes.</p>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Prerequisites</h2>
                <ul className="list-disc list-inside text-zinc-400 space-y-2 mb-6">
                    <li>Go 1.21 or higher</li>
                    <li>Git</li>
                </ul>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Clone and Build</h2>
                <CodeBlock title="Terminal">{`git clone https://github.com/AuraReaper/strangedb.git
cd strangedb
go build -o build/strangedb ./cmd/strangedb
go build -o build/strange-cli ./cmd/cli`}</CodeBlock>

                <p className="text-zinc-400 mt-4">
                    This creates two binaries: <code className="text-violet-400 bg-zinc-800 px-1.5 py-0.5 rounded">strangedb</code> (server) and <code className="text-violet-400 bg-zinc-800 px-1.5 py-0.5 rounded">strange-cli</code> (interactive CLI).
                </p>
            </>
        ),
    },
    quickstart: {
        title: 'Quick Start',
        content: (
            <>
                <p className="text-zinc-400 mb-6">The fastest way to get a cluster running.</p>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Using the CLI (Recommended)</h2>
                <p className="text-zinc-400 mb-4">The CLI automatically starts a 3-node local cluster:</p>
                <CodeBlock title="Terminal">{`./build/strange-cli`}</CodeBlock>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Manual Cluster Setup</h2>
                <p className="text-zinc-400 mb-4">Start each node in a separate terminal:</p>
                <CodeBlock title="Terminal 1 - Seed Node">{`./build/strangedb --port 9000 --gossip-port 9010 --node-id node1`}</CodeBlock>
                <CodeBlock title="Terminal 2">{`./build/strangedb --port 9001 --gossip-port 9011 --node-id node2 --join localhost:9010`}</CodeBlock>
                <CodeBlock title="Terminal 3">{`./build/strangedb --port 9002 --gossip-port 9012 --node-id node3 --join localhost:9010`}</CodeBlock>
            </>
        ),
    },
    configuration: {
        title: 'Configuration',
        content: (
            <>
                <p className="text-zinc-400 mb-6">Available command-line flags for the StrangeDB server.</p>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Server Flags</h2>
                <Table
                    headers={['Flag', 'Default', 'Description']}
                    rows={[
                        ['`--port`', '9000', 'HTTP server port'],
                        ['`--gossip-port`', '9010', 'Gossip protocol port'],
                        ['`--node-id`', 'auto', 'Unique node identifier'],
                        ['`--join`', '-', 'Seed node address to join'],
                        ['`--data-dir`', './data', 'Data storage directory'],
                    ]}
                />
            </>
        ),
    },
    'cli-overview': {
        title: 'CLI Overview',
        content: (
            <>
                <p className="text-zinc-400 mb-6">The <code className="text-violet-400 bg-zinc-800 px-1.5 py-0.5 rounded">strange-cli</code> provides an interactive TUI for managing your cluster.</p>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Starting the CLI</h2>
                <CodeBlock title="Terminal">{`./build/strange-cli`}</CodeBlock>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">CLI Flags</h2>
                <Table
                    headers={['Flag', 'Description']}
                    rows={[
                        ['`--single`', 'Start single node only'],
                        ['`--no-start`', 'Connect to existing cluster'],
                        ['`--admin`', 'Enable admin mode'],
                    ]}
                />
            </>
        ),
    },
    'cli-operations': {
        title: 'Key Operations',
        content: (
            <>
                <p className="text-zinc-400 mb-6">Keyboard shortcuts available in the TUI.</p>

                <Table
                    headers={['Key', 'Operation', 'Description']}
                    rows={[
                        ['`s`', 'SET', 'Store a key-value pair'],
                        ['`g`', 'GET', 'Retrieve a value by key'],
                        ['`d`', 'DELETE', 'Remove a key'],
                        ['`Tab`', 'Switch', 'Switch between tabs'],
                        ['`q`', 'Quit', 'Exit the CLI'],
                    ]}
                />
            </>
        ),
    },
    'api-health': {
        title: 'Health',
        content: (
            <>
                <div className="bg-green-500/10 border border-green-500/20 rounded-lg px-4 py-2 mb-6">
                    <code className="text-green-400 font-mono">GET /health</code>
                </div>
                <p className="text-zinc-400 mb-6">Returns the health status of the node.</p>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Example</h2>
                <CodeBlock title="Request">{`curl http://localhost:9000/health`}</CodeBlock>
                <CodeBlock title="Response">{`{
  "status": "healthy",
  "node_id": "node1",
  "uptime_seconds": 3600
}`}</CodeBlock>
            </>
        ),
    },
    'api-set': {
        title: 'SET',
        content: (
            <>
                <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg px-4 py-2 mb-6">
                    <code className="text-blue-400 font-mono">POST /api/v1/kv</code>
                </div>
                <p className="text-zinc-400 mb-6">Stores a key-value pair with quorum write.</p>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Request Body</h2>
                <CodeBlock title="JSON">{`{
  "key": "user:1",
  "value": "john"
}`}</CodeBlock>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Example</h2>
                <CodeBlock title="Request">{`curl -X POST http://localhost:9000/api/v1/kv \\
  -H "Content-Type: application/json" \\
  -d '{"key": "user:1", "value": "john"}'`}</CodeBlock>
                <CodeBlock title="Response">{`{
  "success": true,
  "key": "user:1",
  "timestamp": {...}
}`}</CodeBlock>
            </>
        ),
    },
    'api-get': {
        title: 'GET',
        content: (
            <>
                <div className="bg-green-500/10 border border-green-500/20 rounded-lg px-4 py-2 mb-6">
                    <code className="text-green-400 font-mono">GET /api/v1/kv/:key</code>
                </div>
                <p className="text-zinc-400 mb-6">Retrieves the value for a key with quorum read.</p>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Example</h2>
                <CodeBlock title="Request">{`curl http://localhost:9000/api/v1/kv/user:1`}</CodeBlock>
                <CodeBlock title="Response">{`{
  "key": "user:1",
  "value": "john",
  "timestamp": {...}
}`}</CodeBlock>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Errors</h2>
                <Table
                    headers={['Status', 'Description']}
                    rows={[
                        ['`404`', 'Key not found'],
                        ['`503`', 'Quorum not reached'],
                    ]}
                />
            </>
        ),
    },
    'api-delete': {
        title: 'DELETE',
        content: (
            <>
                <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2 mb-6">
                    <code className="text-red-400 font-mono">DELETE /api/v1/kv/:key</code>
                </div>
                <p className="text-zinc-400 mb-6">Deletes a key (creates a tombstone).</p>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Example</h2>
                <CodeBlock title="Request">{`curl -X DELETE http://localhost:9000/api/v1/kv/user:1`}</CodeBlock>
                <CodeBlock title="Response">{`{
  "success": true,
  "key": "user:1",
  "tombstone_created": true
}`}</CodeBlock>
            </>
        ),
    },
    'api-list': {
        title: 'LIST',
        content: (
            <>
                <div className="bg-violet-500/10 border border-violet-500/20 rounded-lg px-4 py-2 mb-6">
                    <code className="text-violet-400 font-mono">GET /api/v1/keys</code>
                </div>
                <p className="text-zinc-400 mb-6">Lists all keys with optional filtering and sorting.</p>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Query Parameters</h2>
                <Table
                    headers={['Parameter', 'Default', 'Description']}
                    rows={[
                        ['`prefix`', '""', 'Filter keys by prefix'],
                        ['`sort`', 'asc', 'Sort order (asc/desc)'],
                        ['`limit`', '100', 'Maximum results'],
                    ]}
                />

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Example</h2>
                <CodeBlock title="Request">{`curl "http://localhost:9000/api/v1/keys?prefix=user:&sort=desc&limit=10"`}</CodeBlock>
                <CodeBlock title="Response">{`{
  "keys": [
    {"key": "user:3", "value": "alice"},
    {"key": "user:2", "value": "bob"},
    {"key": "user:1", "value": "john"}
  ],
  "total": 3
}`}</CodeBlock>
            </>
        ),
    },
    'api-cluster': {
        title: 'Cluster Status',
        content: (
            <>
                <div className="bg-green-500/10 border border-green-500/20 rounded-lg px-4 py-2 mb-6">
                    <code className="text-green-400 font-mono">GET /api/v1/cluster/status</code>
                </div>
                <p className="text-zinc-400 mb-6">Returns the status of all cluster members.</p>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Example</h2>
                <CodeBlock title="Response">{`{
  "node_id": "node1",
  "members": [
    {"addr": "localhost:9000", "status": "alive"},
    {"addr": "localhost:9001", "status": "alive"},
    {"addr": "localhost:9002", "status": "alive"}
  ],
  "total": 3
}`}</CodeBlock>
            </>
        ),
    },
    'consistent-hashing': {
        title: 'Consistent Hashing',
        content: (
            <>
                <p className="text-zinc-400 mb-6">StrangeDB uses consistent hashing to distribute keys evenly across nodes.</p>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">How It Works</h2>
                <ul className="space-y-3 text-zinc-400 mb-6">
                    <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-violet-500/20 text-violet-400 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">1</span>
                        <span>Each node is assigned multiple <strong className="text-white">virtual nodes</strong> on the hash ring</span>
                    </li>
                    <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-violet-500/20 text-violet-400 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">2</span>
                        <span>Keys are hashed and placed on the ring</span>
                    </li>
                    <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-violet-500/20 text-violet-400 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">3</span>
                        <span>The key is stored on the next N nodes clockwise (N = replication factor)</span>
                    </li>
                </ul>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Benefits</h2>
                <ul className="list-disc list-inside text-zinc-400 space-y-2">
                    <li>Adding/removing nodes only affects neighboring keys</li>
                    <li>Virtual nodes ensure even distribution</li>
                    <li>Predictable key ownership</li>
                </ul>
            </>
        ),
    },
    quorum: {
        title: 'Quorum Replication',
        content: (
            <>
                <p className="text-zinc-400 mb-6">StrangeDB uses quorum-based replication for consistency guarantees.</p>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Parameters</h2>
                <div className="grid grid-cols-3 gap-4 mb-6">
                    <div className="bg-zinc-800/50 rounded-lg p-4 text-center border border-zinc-700">
                        <p className="text-2xl font-bold text-violet-400">N=3</p>
                        <p className="text-xs text-zinc-500 mt-1">Replication Factor</p>
                    </div>
                    <div className="bg-zinc-800/50 rounded-lg p-4 text-center border border-zinc-700">
                        <p className="text-2xl font-bold text-blue-400">W=2</p>
                        <p className="text-xs text-zinc-500 mt-1">Write Quorum</p>
                    </div>
                    <div className="bg-zinc-800/50 rounded-lg p-4 text-center border border-zinc-700">
                        <p className="text-2xl font-bold text-green-400">R=2</p>
                        <p className="text-xs text-zinc-500 mt-1">Read Quorum</p>
                    </div>
                </div>

                <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-4">
                    <p className="text-sm text-blue-300">
                        With <strong>W + R &gt; N</strong>, reads always see the latest write (strong consistency).
                    </p>
                </div>
            </>
        ),
    },
    crdt: {
        title: 'CRDT & LWW',
        content: (
            <>
                <p className="text-zinc-400 mb-6">StrangeDB uses <strong className="text-white">Last-Write-Wins (LWW) Registers</strong> for conflict resolution.</p>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Implementation</h2>
                <ul className="space-y-3 text-zinc-400 mb-6">
                    <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">•</span>
                        <span>Each value has a <strong className="text-white">Hybrid Logical Clock (HLC)</strong> timestamp</span>
                    </li>
                    <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">•</span>
                        <span>On conflict, the value with the highest timestamp wins</span>
                    </li>
                    <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">•</span>
                        <span>HLC combines physical time with logical counter for ordering</span>
                    </li>
                </ul>

                <h2 className="text-xl font-semibold text-white mt-8 mb-4">Tombstones</h2>
                <p className="text-zinc-400">
                    Deletes are implemented as <strong className="text-white">tombstones</strong> - a special marker with a timestamp. This ensures deletes propagate correctly across replicas.
                </p>
            </>
        ),
    },
};

export default function DocsPage() {
    const [activeDoc, setActiveDoc] = useState('installation');
    const [searchQuery, setSearchQuery] = useState('');
    const [expandedSections, setExpandedSections] = useState<string[]>(docsSidebar.map(s => s.title));

    const toggleSection = (title: string) => {
        setExpandedSections(prev =>
            prev.includes(title) ? prev.filter(t => t !== title) : [...prev, title]
        );
    };

    const currentDoc = docsContent[activeDoc];

    // Filter items based on search
    const filteredSidebar = docsSidebar.map(section => ({
        ...section,
        items: section.items.filter(item =>
            item.name.toLowerCase().includes(searchQuery.toLowerCase())
        ),
    })).filter(section => section.items.length > 0);

    return (
        <div className="min-h-screen bg-[#0a0a0f] flex">
            {/* Sidebar */}
            <aside className="fixed left-0 top-0 h-full w-72 bg-zinc-900/80 border-r border-zinc-800 flex flex-col z-50">
                {/* Logo */}
                <div className="h-16 flex items-center gap-3 px-5 border-b border-zinc-800">
                    <Link href="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
                        <Image src="/logo.jpg" alt="StrangeDB" width={32} height={32} className="rounded-lg" />
                        <span className="text-base font-semibold text-white">StrangeDB</span>
                    </Link>
                </div>

                {/* Search */}
                <div className="p-4 border-b border-zinc-800">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                        <input
                            type="text"
                            placeholder="Search docs..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 bg-zinc-800/50 border border-zinc-700 rounded-lg text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500/20"
                        />
                        {searchQuery && (
                            <button
                                onClick={() => setSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                            >
                                ×
                            </button>
                        )}
                    </div>
                </div>

                {/* Navigation */}
                <nav className="flex-1 overflow-y-auto py-4 px-3">
                    {filteredSidebar.map((section) => {
                        const Icon = section.icon;
                        return (
                            <div key={section.title} className="mb-5">
                                <button
                                    onClick={() => toggleSection(section.title)}
                                    className="flex items-center justify-between w-full px-3 py-2 text-xs font-semibold text-zinc-400 uppercase tracking-wider hover:text-white rounded-lg hover:bg-zinc-800/50 transition-colors"
                                >
                                    <div className="flex items-center gap-2">
                                        <Icon className="w-4 h-4" />
                                        {section.title}
                                    </div>
                                    {expandedSections.includes(section.title) ? (
                                        <ChevronDown className="w-4 h-4" />
                                    ) : (
                                        <ChevronRight className="w-4 h-4" />
                                    )}
                                </button>
                                {expandedSections.includes(section.title) && (
                                    <div className="mt-1 ml-2 space-y-0.5">
                                        {section.items.map((item) => (
                                            <button
                                                key={item.id}
                                                onClick={() => setActiveDoc(item.id)}
                                                className={`w-full text-left px-4 py-2 rounded-lg text-sm transition-all ${activeDoc === item.id
                                                        ? 'bg-violet-600/20 text-violet-300 border-l-2 border-violet-500 pl-[14px]'
                                                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
                                                    }`}
                                            >
                                                {item.name}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </nav>

                {/* Back */}
                <div className="p-4 border-t border-zinc-800">
                    <Link
                        href="/"
                        className="flex items-center gap-2 px-3 py-2 text-sm text-zinc-400 hover:text-white hover:bg-zinc-800/50 rounded-lg transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" /> Back to Home
                    </Link>
                </div>
            </aside>

            {/* Content */}
            <main className="flex-1 ml-72">
                {/* Top bar */}
                <header className="sticky top-0 z-40 bg-[#0a0a0f]/80 backdrop-blur-lg border-b border-zinc-800/50">
                    <div className="max-w-4xl mx-auto px-8 h-16 flex items-center">
                        <span className="text-sm text-zinc-500">Documentation</span>
                        <span className="mx-2 text-zinc-700">/</span>
                        <span className="text-sm text-white">{currentDoc?.title}</span>
                    </div>
                </header>

                <div className="max-w-4xl mx-auto px-8 py-12">
                    <h1 className="text-4xl font-bold text-white mb-2">{currentDoc?.title}</h1>
                    <div className="h-1 w-20 bg-gradient-to-r from-violet-500 to-orange-500 rounded-full mb-8" />

                    <div className="prose-custom">
                        {currentDoc?.content}
                    </div>
                </div>
            </main>
        </div>
    );
}
