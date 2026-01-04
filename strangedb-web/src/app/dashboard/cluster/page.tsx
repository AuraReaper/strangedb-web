'use client';

import { useEffect, useState } from 'react';
import { getClusterStatus, ClusterStatus } from '@/lib/api';
import { Server, Wifi, WifiOff, RefreshCw, Loader2 } from 'lucide-react';

export default function ClusterPage() {
    const [cluster, setCluster] = useState<ClusterStatus | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const fetchData = async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        try {
            const data = await getClusterStatus();
            setCluster(data);
        } catch (err) {
            console.error('Failed to fetch cluster status:', err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(() => fetchData(), 5000);
        return () => clearInterval(interval);
    }, []);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-96">
                <Loader2 className="w-6 h-6 text-violet-500 animate-spin" />
            </div>
        );
    }

    const aliveNodes = cluster?.members?.filter(m => m.status === 'alive').length || 0;
    const totalNodes = cluster?.total || 0;

    return (
        <div className="animate-fade-in space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-semibold text-white">Cluster</h1>
                    <p className="text-sm text-zinc-400">Monitor all nodes in your cluster</p>
                </div>
                <button
                    onClick={() => fetchData(true)}
                    disabled={refreshing}
                    className="flex items-center gap-2 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-white hover:bg-zinc-700 transition-colors disabled:opacity-50"
                >
                    <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                    Refresh
                </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4">
                <div className="bg-zinc-900 rounded-lg p-4 border border-zinc-800">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
                            <Server className="w-5 h-5 text-violet-400" />
                        </div>
                        <div>
                            <p className="text-xs text-zinc-500">Total Nodes</p>
                            <p className="text-xl font-semibold text-white">{totalNodes}</p>
                        </div>
                    </div>
                </div>

                <div className="bg-zinc-900 rounded-lg p-4 border border-zinc-800">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                            <Wifi className="w-5 h-5 text-green-400" />
                        </div>
                        <div>
                            <p className="text-xs text-zinc-500">Online</p>
                            <p className="text-xl font-semibold text-green-400">{aliveNodes}</p>
                        </div>
                    </div>
                </div>

                <div className="bg-zinc-900 rounded-lg p-4 border border-zinc-800">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-red-500/10 flex items-center justify-center">
                            <WifiOff className="w-5 h-5 text-red-400" />
                        </div>
                        <div>
                            <p className="text-xs text-zinc-500">Offline</p>
                            <p className="text-xl font-semibold text-red-400">{totalNodes - aliveNodes}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Node Grid */}
            <div className="bg-zinc-900 rounded-lg border border-zinc-800">
                <div className="px-4 py-3 border-b border-zinc-800">
                    <h2 className="text-sm font-medium text-white">Node Details</h2>
                </div>
                <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {cluster?.members?.map((node, i) => (
                        <div key={i} className={`p-4 rounded-lg border ${node.status === 'alive' ? 'bg-zinc-800/50 border-zinc-700' : 'bg-red-500/5 border-red-500/20'}`}>
                            <div className="flex items-center gap-2 mb-3">
                                <span className="relative flex h-2.5 w-2.5">
                                    {node.status === 'alive' && (
                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                                    )}
                                    <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${node.status === 'alive' ? 'bg-green-500' : 'bg-red-500'}`}></span>
                                </span>
                                <span className={`text-[10px] font-medium px-2 py-0.5 rounded uppercase ${node.status === 'alive' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                                    }`}>
                                    {node.status}
                                </span>
                            </div>
                            <div className="space-y-2">
                                <div>
                                    <p className="text-[10px] text-zinc-500 uppercase">Address</p>
                                    <p className="text-sm text-white font-mono">{node.addr}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] text-zinc-500 uppercase">Node ID</p>
                                    <p className="text-xs text-zinc-400 font-mono break-all">{node.node_id}</p>
                                </div>
                            </div>
                        </div>
                    ))}

                    {(!cluster?.members || cluster.members.length === 0) && (
                        <div className="col-span-full py-8 text-center text-sm text-zinc-500">
                            No nodes found in the cluster
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
