'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Database, Zap, Shield, GitBranch, ArrowRight, Github, BookOpen, Play } from 'lucide-react';

const features = [
  {
    icon: Database,
    title: 'Consistent Hashing',
    description: 'Keys are distributed across nodes using a consistent hash ring with virtual nodes for balanced load.',
  },
  {
    icon: Shield,
    title: 'Quorum Replication',
    description: 'Read and write operations require quorum consensus, ensuring data consistency across the cluster.',
  },
  {
    icon: Zap,
    title: 'High Performance',
    description: 'Built with Go and BadgerDB for low-latency operations and efficient storage.',
  },
  {
    icon: GitBranch,
    title: 'CRDT Conflict Resolution',
    description: 'Last-Write-Wins registers with hybrid logical clocks for automatic conflict resolution.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0f]">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-violet-900/20 bg-[#0a0a0f]/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image src="/logo.jpg" alt="StrangeDB" width={36} height={36} className="rounded-lg" />
            <span className="text-lg font-semibold text-white">StrangeDB</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/docs" className="text-sm text-zinc-400 hover:text-white transition-colors">
              Docs
            </Link>
            <Link href="/try" className="text-sm text-zinc-400 hover:text-white transition-colors">
              Try It
            </Link>
            <a
              href="https://github.com/AuraReaper/strangedb"
              target="_blank"
              className="text-sm text-zinc-400 hover:text-white transition-colors flex items-center gap-1"
            >
              <Github className="w-4 h-4" />
              GitHub
            </a>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-32 pb-20 px-6">
        <div className="max-w-4xl mx-auto text-center">
          {/* Logo with glow */}
          <div className="relative w-32 h-32 mx-auto mb-8">
            <div className="absolute inset-0 rounded-2xl mystic-glow animate-glow" />
            <Image
              src="/logo.jpg"
              alt="StrangeDB"
              width={128}
              height={128}
              className="relative rounded-2xl border border-violet-500/30"
            />
          </div>

          <h1 className="text-5xl md:text-6xl font-bold mb-6">
            <span className="mystic-text">StrangeDB</span>
          </h1>

          <p className="text-xl text-zinc-400 mb-4 max-w-2xl mx-auto">
            A distributed, highly available key-value store built with Go.
            Features consistent hashing, quorum replication, and CRDT-based conflict resolution.
          </p>

          {/* Personal project note */}
          <p className="text-sm text-zinc-500 mb-8">
            🎓 A personal learning project exploring distributed systems concepts
          </p>

          {/* CTA Buttons */}
          <div className="flex items-center justify-center gap-4">
            <Link
              href="/try"
              className="group px-6 py-3 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white rounded-xl font-medium flex items-center gap-2 transition-all shadow-lg shadow-violet-500/25"
            >
              <Play className="w-4 h-4" />
              Try StrangeDB
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
            <Link
              href="/docs"
              className="px-6 py-3 border border-zinc-700 hover:border-zinc-600 text-white rounded-xl font-medium flex items-center gap-2 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              Documentation
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-6 border-t border-violet-900/20">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-bold text-white text-center mb-4">Features</h2>
          <p className="text-zinc-400 text-center mb-12 max-w-xl mx-auto">
            Built from scratch to understand distributed database internals
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {features.map((feature, i) => {
              const Icon = feature.icon;
              return (
                <div
                  key={i}
                  className="group p-6 rounded-xl bg-zinc-900/50 border border-zinc-800 hover:border-violet-500/30 transition-all"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500/20 to-orange-500/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <Icon className="w-6 h-6 text-violet-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
                  <p className="text-sm text-zinc-400">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tech Stack */}
      <section className="py-20 px-6 border-t border-violet-900/20">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Built With</h2>
          <div className="flex flex-wrap justify-center gap-4 mt-8">
            {['Go', 'BadgerDB', 'Consistent Hashing', 'SWIM Gossip', 'HLC', 'Fiber'].map((tech) => (
              <span
                key={tech}
                className="px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm text-zinc-300"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Performance */}
      <section className="py-20 px-6 border-t border-violet-900/20">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-bold text-white text-center mb-4">Performance</h2>
          <p className="text-zinc-400 text-center mb-12 max-w-xl mx-auto">
            Benchmark results on a 3-node local cluster
          </p>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6 text-center">
              <p className="text-3xl font-bold text-violet-400">12,500</p>
              <p className="text-sm text-zinc-500 mt-1">Writes/sec</p>
            </div>
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6 text-center">
              <p className="text-3xl font-bold text-green-400">45,000</p>
              <p className="text-sm text-zinc-500 mt-1">Reads/sec</p>
            </div>
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6 text-center">
              <p className="text-3xl font-bold text-blue-400">2.3ms</p>
              <p className="text-sm text-zinc-500 mt-1">Avg Latency</p>
            </div>
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-6 text-center">
              <p className="text-3xl font-bold text-orange-400">156 MB/s</p>
              <p className="text-sm text-zinc-500 mt-1">Throughput</p>
            </div>
          </div>

          <p className="text-xs text-zinc-600 text-center mt-6">
            * Placeholder data. Run actual benchmarks to get real metrics.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 border-t border-violet-900/20">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image src="/logo.jpg" alt="StrangeDB" width={24} height={24} className="rounded" />
            <span className="text-sm text-zinc-500">StrangeDB • Personal Project</span>
          </div>
          <a
            href="https://github.com/AuraReaper/strangedb"
            target="_blank"
            className="text-sm text-zinc-500 hover:text-white transition-colors flex items-center gap-2"
          >
            <Github className="w-4 h-4" />
            View on GitHub
          </a>
        </div>
      </footer>
    </div>
  );
}
