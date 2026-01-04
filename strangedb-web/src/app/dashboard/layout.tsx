'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { getClusterStatus, getHealth, ClusterStatus, HealthStatus } from '@/lib/api';
import { Home, Server, Key, BarChart3, Activity, Clock, ArrowRight, Loader2 } from 'lucide-react';
import { usePathname } from 'next/navigation';

const navItems = [
    { name: 'Overview', href: '/dashboard', icon: Home },
    { name: 'Cluster', href: '/dashboard/cluster', icon: Server },
    { name: 'Keys', href: '/dashboard/keys', icon: Key },
    { name: 'Benchmark', href: '/dashboard/benchmark', icon: BarChart3 },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();

    return (
        <div className="min-h-screen bg-[#0a0a0f] flex">
            {/* Sidebar */}
            <aside className="fixed left-0 top-0 h-full w-56 bg-zinc-900/50 border-r border-zinc-800 flex flex-col z-50">
                <div className="h-14 flex items-center gap-3 px-4 border-b border-zinc-800">
                    <Link href="/" className="flex items-center gap-3">
                        <Image src="/logo.jpg" alt="StrangeDB" width={28} height={28} className="rounded" />
                        <span className="text-sm font-semibold text-white">StrangeDB</span>
                    </Link>
                </div>

                <nav className="flex-1 p-3 space-y-1">
                    {navItems.map((item) => {
                        const isActive = pathname === item.href;
                        const Icon = item.icon;
                        return (
                            <Link
                                key={item.name}
                                href={item.href}
                                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isActive
                                        ? 'bg-violet-600 text-white'
                                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                                    }`}
                            >
                                <Icon className="w-4 h-4" />
                                {item.name}
                            </Link>
                        );
                    })}
                </nav>

                <div className="p-3 border-t border-zinc-800">
                    <Link
                        href="/"
                        className="flex items-center gap-2 px-3 py-2 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
                    >
                        ← Back to Home
                    </Link>
                </div>
            </aside>

            {/* Main content */}
            <main className="flex-1 ml-56">
                <header className="h-14 border-b border-zinc-800 bg-zinc-900/30 backdrop-blur-sm sticky top-0 z-40 flex items-center justify-between px-6">
                    <span className="text-sm text-zinc-400">Dashboard</span>
                    <ConnectionStatus />
                </header>
                <div className="p-6">{children}</div>
            </main>
        </div>
    );
}

function ConnectionStatus() {
    const [status, setStatus] = useState<'checking' | 'connected' | 'disconnected'>('checking');

    useEffect(() => {
        const check = async () => {
            try {
                await getHealth();
                setStatus('connected');
            } catch {
                setStatus('disconnected');
            }
        };
        check();
        const interval = setInterval(check, 5000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${status === 'connected' ? 'bg-green-500' :
                    status === 'disconnected' ? 'bg-red-500' : 'bg-zinc-500 animate-pulse'
                }`} />
            <span className="text-xs text-zinc-400">
                {status === 'connected' ? 'Connected' : status === 'disconnected' ? 'Disconnected' : 'Checking...'}
            </span>
        </div>
    );
}
