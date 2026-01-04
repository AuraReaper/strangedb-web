'use client';

import { useState } from 'react';
import { BarChart3, Zap, Clock, TrendingUp, Play, Loader2 } from 'lucide-react';

// Placeholder benchmark data
const benchmarkResults = {
    writeOps: 12500,
    readOps: 45000,
    avgLatencyMs: 2.3,
    p99LatencyMs: 8.5,
    throughputMBs: 156,
};

const latencyData = [
    { operation: 'SET', avg: 2.1, p50: 1.8, p99: 7.2 },
    { operation: 'GET', avg: 0.8, p50: 0.6, p99: 3.1 },
    { operation: 'DELETE', avg: 1.9, p50: 1.5, p99: 6.8 },
];

export default function BenchmarkPage() {
    const [running, setRunning] = useState(false);

    const runBenchmark = async () => {
        setRunning(true);
        // Simulated benchmark run
        await new Promise(r => setTimeout(r, 3000));
        setRunning(false);
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Benchmark Results</h1>
                    <p className="text-sm text-zinc-400">Performance metrics and throughput analysis</p>
                </div>
                <button
                    onClick={runBenchmark}
                    disabled={running}
                    className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-lg text-sm font-medium disabled:opacity-50 transition-colors"
                >
                    {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                    {running ? 'Running...' : 'Run Benchmark'}
                </button>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-zinc-900 rounded-xl p-5 border border-zinc-800">
                    <div className="flex items-center gap-2 mb-3">
                        <div className="w-9 h-9 rounded-lg bg-violet-500/10 flex items-center justify-center">
                            <Zap className="w-4 h-4 text-violet-400" />
                        </div>
                        <span className="text-xs text-zinc-400">Write Ops/sec</span>
                    </div>
                    <p className="text-2xl font-semibold text-white">{benchmarkResults.writeOps.toLocaleString()}</p>
                </div>

                <div className="bg-zinc-900 rounded-xl p-5 border border-zinc-800">
                    <div className="flex items-center gap-2 mb-3">
                        <div className="w-9 h-9 rounded-lg bg-green-500/10 flex items-center justify-center">
                            <TrendingUp className="w-4 h-4 text-green-400" />
                        </div>
                        <span className="text-xs text-zinc-400">Read Ops/sec</span>
                    </div>
                    <p className="text-2xl font-semibold text-white">{benchmarkResults.readOps.toLocaleString()}</p>
                </div>

                <div className="bg-zinc-900 rounded-xl p-5 border border-zinc-800">
                    <div className="flex items-center gap-2 mb-3">
                        <div className="w-9 h-9 rounded-lg bg-blue-500/10 flex items-center justify-center">
                            <Clock className="w-4 h-4 text-blue-400" />
                        </div>
                        <span className="text-xs text-zinc-400">Avg Latency</span>
                    </div>
                    <p className="text-2xl font-semibold text-white">{benchmarkResults.avgLatencyMs}ms</p>
                </div>

                <div className="bg-zinc-900 rounded-xl p-5 border border-zinc-800">
                    <div className="flex items-center gap-2 mb-3">
                        <div className="w-9 h-9 rounded-lg bg-orange-500/10 flex items-center justify-center">
                            <BarChart3 className="w-4 h-4 text-orange-400" />
                        </div>
                        <span className="text-xs text-zinc-400">Throughput</span>
                    </div>
                    <p className="text-2xl font-semibold text-white">{benchmarkResults.throughputMBs} MB/s</p>
                </div>
            </div>

            {/* Latency Table */}
            <div className="bg-zinc-900 rounded-xl border border-zinc-800">
                <div className="px-4 py-3 border-b border-zinc-800">
                    <h2 className="text-sm font-medium text-white">Latency Breakdown</h2>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-zinc-800">
                                <th className="text-left py-3 px-4 text-xs text-zinc-400 font-medium uppercase">Operation</th>
                                <th className="text-right py-3 px-4 text-xs text-zinc-400 font-medium uppercase">Avg (ms)</th>
                                <th className="text-right py-3 px-4 text-xs text-zinc-400 font-medium uppercase">P50 (ms)</th>
                                <th className="text-right py-3 px-4 text-xs text-zinc-400 font-medium uppercase">P99 (ms)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {latencyData.map((row) => (
                                <tr key={row.operation} className="border-b border-zinc-800 last:border-0">
                                    <td className="py-3 px-4">
                                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${row.operation === 'GET' ? 'bg-green-500/20 text-green-400' :
                                                row.operation === 'SET' ? 'bg-blue-500/20 text-blue-400' :
                                                    'bg-red-500/20 text-red-400'
                                            }`}>
                                            {row.operation}
                                        </span>
                                    </td>
                                    <td className="py-3 px-4 text-right text-white font-mono">{row.avg}</td>
                                    <td className="py-3 px-4 text-right text-white font-mono">{row.p50}</td>
                                    <td className="py-3 px-4 text-right text-white font-mono">{row.p99}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Test Configuration */}
            <div className="bg-zinc-900/50 rounded-xl border border-zinc-800 p-6">
                <h3 className="text-sm font-medium text-white mb-4">Test Configuration</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                        <p className="text-zinc-500 text-xs mb-1">Nodes</p>
                        <p className="text-white">3</p>
                    </div>
                    <div>
                        <p className="text-zinc-500 text-xs mb-1">Replication</p>
                        <p className="text-white">RF=3, W=2, R=2</p>
                    </div>
                    <div>
                        <p className="text-zinc-500 text-xs mb-1">Value Size</p>
                        <p className="text-white">1 KB</p>
                    </div>
                    <div>
                        <p className="text-zinc-500 text-xs mb-1">Concurrency</p>
                        <p className="text-white">100 clients</p>
                    </div>
                </div>
            </div>

            {/* Disclaimer */}
            <p className="text-xs text-zinc-500 text-center">
                * Benchmark results are placeholder data. Run an actual benchmark to get real metrics.
            </p>
        </div>
    );
}
