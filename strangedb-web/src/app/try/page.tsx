'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, Terminal, CheckCircle2, XCircle, Loader2, ArrowRight, Copy, Check } from 'lucide-react';

type Step = {
    id: number;
    title: string;
    command: string;
    description: string;
};

const steps: Step[] = [
    {
        id: 1,
        title: 'Clone Repository',
        command: 'git clone https://github.com/AuraReaper/strangedb.git && cd strangedb',
        description: 'Clone the StrangeDB repository',
    },
    {
        id: 2,
        title: 'Build',
        command: 'go build -o build/strangedb ./cmd/strangedb && go build -o build/strange-cli ./cmd/cli',
        description: 'Build the server and CLI binaries',
    },
    {
        id: 3,
        title: 'Start Cluster',
        command: './build/strange-cli',
        description: 'Start a 3-node local cluster with the CLI',
    },
];

export default function TryPage() {
    const [currentStep, setCurrentStep] = useState(0);
    const [copied, setCopied] = useState<number | null>(null);
    const [checking, setChecking] = useState(false);
    const [connected, setConnected] = useState(false);

    const copyCommand = (command: string, stepId: number) => {
        navigator.clipboard.writeText(command);
        setCopied(stepId);
        setTimeout(() => setCopied(null), 2000);
    };

    const checkConnection = async () => {
        setChecking(true);
        try {
            const res = await fetch('http://localhost:9000/health');
            if (res.ok) {
                setConnected(true);
            }
        } catch {
            setConnected(false);
        }
        setChecking(false);
    };

    useEffect(() => {
        // Auto-check connection every 3 seconds
        const interval = setInterval(checkConnection, 3000);
        checkConnection(); // Initial check
        return () => clearInterval(interval);
    }, []);

    if (connected) {
        // Redirect to dashboard after successful connection
        return (
            <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
                <div className="text-center animate-fade-in">
                    <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-green-500/20 flex items-center justify-center">
                        <CheckCircle2 className="w-10 h-10 text-green-400" />
                    </div>
                    <h1 className="text-3xl font-bold text-white mb-2">Connected!</h1>
                    <p className="text-zinc-400 mb-8">StrangeDB cluster is running</p>
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-2 px-6 py-3 bg-violet-600 hover:bg-violet-500 text-white rounded-xl font-medium transition-colors"
                    >
                        Open Dashboard
                        <ArrowRight className="w-4 h-4" />
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#0a0a0f]">
            {/* Header */}
            <header className="border-b border-violet-900/20 bg-[#0a0a0f]/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-3xl mx-auto px-6 h-16 flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-3 text-zinc-400 hover:text-white transition-colors">
                        <ArrowLeft className="w-4 h-4" />
                        <Image src="/logo.jpg" alt="StrangeDB" width={28} height={28} className="rounded" />
                        <span className="font-medium text-white">StrangeDB</span>
                    </Link>
                    <div className="flex items-center gap-2">
                        <Terminal className="w-4 h-4 text-violet-400" />
                        <span className="text-sm text-zinc-400">Setup Guide</span>
                    </div>
                </div>
            </header>

            <main className="max-w-3xl mx-auto px-6 py-12">
                <div className="text-center mb-12">
                    <h1 className="text-4xl font-bold text-white mb-2">Try StrangeDB</h1>
                    <p className="text-zinc-400">Follow these steps to start a local cluster</p>
                </div>

                {/* Connection Status */}
                <div className={`mb-8 p-4 rounded-xl border flex items-center justify-between ${checking
                    ? 'bg-zinc-900 border-zinc-800'
                    : 'bg-violet-500/5 border-violet-500/20'
                    }`}>
                    <div className="flex items-center gap-3">
                        {checking ? (
                            <Loader2 className="w-5 h-5 text-violet-400 animate-spin" />
                        ) : (
                            <XCircle className="w-5 h-5 text-zinc-500" />
                        )}
                        <span className="text-sm text-zinc-300">
                            {checking ? 'Checking connection...' : 'Waiting for cluster on localhost:9000'}
                        </span>
                    </div>
                    <button
                        onClick={checkConnection}
                        disabled={checking}
                        className="text-xs text-violet-400 hover:text-violet-300 disabled:opacity-50"
                    >
                        Check Now
                    </button>
                </div>

                {/* Steps */}
                <div className="space-y-4">
                    {steps.map((step, i) => (
                        <div
                            key={step.id}
                            className={`p-6 rounded-xl border transition-all ${currentStep === i
                                ? 'bg-zinc-900 border-violet-500/30'
                                : currentStep > i
                                    ? 'bg-zinc-900/30 border-zinc-800 opacity-60'
                                    : 'bg-zinc-900/50 border-zinc-800'
                                }`}
                        >
                            <div className="flex items-start gap-4">
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-medium ${currentStep > i
                                    ? 'bg-green-500/20 text-green-400'
                                    : currentStep === i
                                        ? 'bg-violet-500/20 text-violet-400'
                                        : 'bg-zinc-800 text-zinc-500'
                                    }`}>
                                    {currentStep > i ? <CheckCircle2 className="w-4 h-4" /> : step.id}
                                </div>

                                <div className="flex-1">
                                    <h3 className="text-lg font-medium text-white mb-1">{step.title}</h3>
                                    <p className="text-sm text-zinc-400 mb-4">{step.description}</p>

                                    <div className="relative">
                                        <pre className="bg-zinc-950 rounded-lg p-4 pr-12 overflow-x-auto text-sm font-mono text-zinc-300 border border-zinc-800">
                                            {step.command}
                                        </pre>
                                        <button
                                            onClick={() => copyCommand(step.command, step.id)}
                                            className="absolute top-3 right-3 p-2 text-zinc-500 hover:text-white transition-colors"
                                        >
                                            {copied === step.id ? (
                                                <Check className="w-4 h-4 text-green-400" />
                                            ) : (
                                                <Copy className="w-4 h-4" />
                                            )}
                                        </button>
                                    </div>

                                    {currentStep === i && (
                                        <button
                                            onClick={() => setCurrentStep(i + 1)}
                                            className="mt-4 text-sm text-violet-400 hover:text-violet-300 flex items-center gap-1"
                                        >
                                            I've completed this step
                                            <ArrowRight className="w-3 h-3" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Alternative */}
                <div className="mt-12 p-6 rounded-xl bg-zinc-900/50 border border-zinc-800">
                    <h3 className="text-lg font-medium text-white mb-2">Already have it running?</h3>
                    <p className="text-sm text-zinc-400 mb-4">
                        If you already have a StrangeDB cluster running, the dashboard will automatically detect it.
                    </p>
                    <Link
                        href="/docs"
                        className="text-sm text-violet-400 hover:text-violet-300"
                    >
                        View documentation →
                    </Link>
                </div>
            </main>
        </div>
    );
}
