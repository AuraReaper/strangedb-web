'use client';

import { useEffect, useState } from 'react';
import { getClusterStatus, getHealth, ClusterStatus, HealthStatus } from '@/lib/api';
import { Server, Clock, Activity, Loader2, Key, BarChart3 } from 'lucide-react';
import Link from 'next/link';

export default function DashboardOverview() {
    const [cluster, setCluster] = useState<ClusterStatus | null>(null);
    const [health, setHealth] = useState<HealthStatus | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [c, h] = await Promise.all([getClusterStatus(), getHealth()]);
                setCluster(c);
                setHealth(h);
            } catch { }
            setLoading(false);
        };
        fetchData();
        const interval = setInterval(fetchData, 5000);
        return () => clearInterval(interval);
    }, []);

    const formatUptime = (s: number) => {
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        return h > 0 ? `${h}h ${m}m` : `${m}m`;
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="w-6 h-6 text-violet-500 animate-spin" />
            </div>
        );
    }

    const alive = cluster?.members?.filter(m => m.status === 'alive').length || 0;
    const total = cluster?.total || 0;
    const quorum = alive >= Math.ceil((total + 1) / 2);
    const isHealthy = health?.status === 'healthy';

    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <h1 className="text-2xl font-bold text-white">Dashboard</h1>
                <p className="text-sm text-zinc-400">Cluster overview and quick actions</p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-zinc-900 rounded-xl p-5 border border-zinc-800">
                    <div className="flex items-center gap-3 mb-3">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isHealthy ? 'bg-green-500/10' : 'bg-yellow-500/10'}`}>
                            <Activity className={`w-5 h-5 ${isHealthy ? 'text-green-400' : 'text-yellow-400'}`} />
                        </div>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${isHealthy ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
                            {isHealthy ? 'Healthy' : 'Degraded'}
                        </span>
                    </div>
                    <p className="text-xs text-zinc-500">Health Status</p>
                    <p className="text-xl font-semibold text-white capitalize">{health?.status || 'Unknown'}</p>
                </div>

                <div className="bg-zinc-900 rounded-xl p-5 border border-zinc-800">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
                            <Server className="w-5 h-5 text-violet-400" />
                        </div>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${quorum ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                            {quorum ? 'Quorum' : 'No Quorum'}
                        </span>
                    </div>
                    <p className="text-xs text-zinc-500">Nodes</p>
                    <p className="text-xl font-semibold text-white">{alive} / {total}</p>
                </div>

                <div className="bg-zinc-900 rounded-xl p-5 border border-zinc-800">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                            <Clock className="w-5 h-5 text-blue-400" />
                        </div>
                    </div>
                    <p className="text-xs text-zinc-500">Uptime</p>
                    <p className="text-xl font-semibold text-white">{formatUptime(health?.uptime_seconds || 0)}</p>
                </div>
            </div>

            {/* Cluster Members */}
            <div className="bg-zinc-900 rounded-xl border border-zinc-800">
                <div className="px-4 py-3 border-b border-zinc-800 flex justify-between items-center">
                    <h2 className="text-sm font-medium text-white">Cluster Members</h2>
                    <Link href="/dashboard/cluster" className="text-xs text-violet-400 hover:text-violet-300">View all →</Link>
                </div>
                <div className="divide-y divide-zinc-800">
                    {cluster?.members?.slice(0, 4).map((m, i) => (
                        <div key={i} className="flex items-center gap-3 px-4 py-3">
                            <span className={`w-2 h-2 rounded-full ${m.status === 'alive' ? 'bg-green-500' : 'bg-red-500'}`} />
                            <span className="text-sm text-white flex-1">{m.addr}</span>
                            <span className={`text-xs px-2 py-0.5 rounded ${m.status === 'alive' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                                {m.status}
                            </span>
                        </div>
                    ))}
                    {(!cluster?.members || cluster.members.length === 0) && (
                        <div className="py-8 text-center text-sm text-zinc-500">No members found</div>
                    )}
                </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Link href="/dashboard/keys" className="group bg-zinc-900 border border-zinc-800 rounded-xl p-5 hover:border-violet-500/30 transition-colors">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-9 h-9 rounded-lg bg-violet-500/10 flex items-center justify-center">
                            <Key className="w-4 h-4 text-violet-400" />
                        </div>
                        <span className="text-white font-medium">Manage Keys</span>
                    </div>
                    <p className="text-xs text-zinc-400">Create, read, update, delete key-value pairs</p>
                </Link>

                <Link href="/dashboard/benchmark" className="group bg-zinc-900 border border-zinc-800 rounded-xl p-5 hover:border-orange-500/30 transition-colors">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-9 h-9 rounded-lg bg-orange-500/10 flex items-center justify-center">
                            <BarChart3 className="w-4 h-4 text-orange-400" />
                        </div>
                        <span className="text-white font-medium">Benchmarks</span>
                    </div>
                    <p className="text-xs text-zinc-400">View performance test results</p>
                </Link>
            </div>
        </div>
    );
}
