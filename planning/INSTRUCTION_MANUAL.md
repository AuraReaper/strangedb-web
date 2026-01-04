# StrangeDB Instruction Manual

<div align="center">
  <h2>📖 The Complete Guide to Building a Distributed Key-Value Store</h2>
  <p><em>From Zero to Production-Ready in 6 Phases</em></p>
</div>

---

## About This Manual

This manual is designed to be your **complete reference** for building StrangeDB. Each phase is broken down into:

1. **Concept Overview** - What you're building and why
2. **Learning Resources** - Background reading to understand the concepts
3. **Step-by-Step Implementation** - Detailed coding instructions
4. **Code Examples** - Reference implementations
5. **Testing Guide** - How to verify your work
6. **Troubleshooting** - Common issues and solutions

**Who is this for?**
- Developers who know basic Go programming
- Anyone curious about distributed systems
- Builders who want to understand how databases work internally

**Prerequisites:**
- Basic Go knowledge (functions, structs, interfaces)
- Understanding of HTTP APIs
- Familiarity with command line

---

## Table of Contents

### [Phase 1: Foundation](manuals/01_foundation.md)
Build a single-node key-value store
- Project setup
- Configuration management
- Hybrid Logical Clock
- BadgerDB storage
- HTTP API

### [Phase 2: Distributed Core](manuals/02_distributed.md)
Turn single node into a cluster
- Consistent hashing
- gRPC communication
- Gossip protocol
- Request routing
- Replication

### [Phase 3: Consistency](manuals/03_consistency.md)
Make the cluster reliable
- Conflict resolution
- Read repair
- Hinted handoff
- Anti-entropy
- Tombstones

### [Phase 4: Observability](manuals/04_observability.md)
Add monitoring and CLI
- Prometheus metrics
- OpenTelemetry tracing
- strange-cli with Bubble Tea
- Operational tooling

### [Phase 5: Web Dashboard](manuals/05_webui.md)
Build a beautiful web interface
- Next.js dashboard
- Real-time updates
- Hash ring visualization
- Key browser

### [Phase 6: AI Features](manuals/06_ai.md)
Add the "Strange" - AI insights
- Access pattern tracking
- Hot key prediction
- Anomaly detection
- Query insights API

---

## Quick Navigation

| I want to... | Go to... |
|--------------|----------|
| Set up the project | [Phase 1: Project Setup](manuals/01_foundation.md#11-project-setup) |
| Understand HLC | [Phase 1: HLC Implementation](manuals/01_foundation.md#14-hybrid-logical-clock) |
| Learn consistent hashing | [Phase 2: Hash Ring](manuals/02_distributed.md#22-consistent-hash-ring) |
| Implement gossip | [Phase 2: Gossip Protocol](manuals/02_distributed.md#24-gossip-protocol) |
| Fix conflicts | [Phase 3: LWW Resolution](manuals/03_consistency.md#31-last-write-wins) |
| Add metrics | [Phase 4: Prometheus](manuals/04_observability.md#41-metrics) |
| Build CLI | [Phase 4: Bubble Tea](manuals/04_observability.md#44-strange-cli) |
| Create web UI | [Phase 5: Next.js](manuals/05_webui.md#51-project-setup) |

---

## How to Use This Manual

### Reading Order
Follow the phases in order. Each phase builds on the previous one.

### Coding Along
1. Read the concept overview first
2. Check the learning resources if the concept is new
3. Follow the step-by-step implementation
4. Use the code examples as reference
5. Run the tests to verify

### Getting Help
If you're stuck:
1. Check the troubleshooting section
2. Review the code examples
3. Re-read the concept overview
4. Consult the learning resources

---

## Project Overview

### What We're Building

```
┌─────────────────────────────────────────────────────────────────┐
│                         StrangeDB                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Phase 6: AI Insights (Query Pattern Learning)                   │
│  ─────────────────────────────────────────────                   │
│                                                                  │
│  Phase 5: Web Dashboard (Next.js)                                │
│  ────────────────────────────────                                │
│                                                                  │
│  Phase 4: Observability (Metrics, CLI)                           │
│  ─────────────────────────────────────                           │
│                                                                  │
│  Phase 3: Consistency (LWW, Repair, Anti-Entropy)                │
│  ────────────────────────────────────────────────                │
│                                                                  │
│  Phase 2: Distribution (Ring, Gossip, Replication)               │
│  ─────────────────────────────────────────────────               │
│                                                                  │
│  Phase 1: Foundation (Storage, HLC, HTTP API)                    │
│  ────────────────────────────────────────────                    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Tech Stack

| Layer | Technology | Why |
|-------|------------|-----|
| Language | Go | Fast, simple, great for systems |
| Storage | BadgerDB | Embedded, LSM-based, pure Go |
| Inter-node | gRPC | Binary protocol, streaming |
| API | HTTP/REST | Universal client support |
| Time | HLC | Better than Lamport, handles drift |
| Routing | Consistent Hash | Minimal rehashing on scale |
| Membership | SWIM Gossip | Efficient failure detection |
| CLI | Bubble Tea | Beautiful TUI in Go |
| Web | Next.js | Modern React, great DX |

---

## Phase Summary Cards

### Phase 1: Foundation
```
┌──────────────────────────────────────┐
│ 🏗️ PHASE 1: FOUNDATION               │
├──────────────────────────────────────┤
│ Goal: Single-node KV store           │
│                                      │
│ You'll build:                        │
│ • BadgerDB storage layer             │
│ • Hybrid Logical Clock               │
│ • HTTP REST API                      │
│ • Configuration system               │
│ • Docker containerization            │
│                                      │
│ Key concepts:                        │
│ • Key-value storage                  │
│ • Logical timestamps                 │
│ • REST APIs                          │
│                                      │
│ Difficulty: ⭐⭐☆☆☆                  │
│ Estimated time: 2 weeks              │
└──────────────────────────────────────┘
```

### Phase 2: Distributed Core
```
┌──────────────────────────────────────┐
│ 🌐 PHASE 2: DISTRIBUTED CORE         │
├──────────────────────────────────────┤
│ Goal: Multi-node cluster             │
│                                      │
│ You'll build:                        │
│ • Consistent hash ring               │
│ • gRPC node communication            │
│ • Gossip protocol                    │
│ • Request routing                    │
│ • Data replication                   │
│                                      │
│ Key concepts:                        │
│ • Consistent hashing                 │
│ • Virtual nodes                      │
│ • SWIM gossip                        │
│ • Quorum reads/writes                │
│                                      │
│ Difficulty: ⭐⭐⭐⭐☆                  │
│ Estimated time: 3 weeks              │
└──────────────────────────────────────┘
```

### Phase 3: Consistency
```
┌──────────────────────────────────────┐
│ 🔄 PHASE 3: CONSISTENCY              │
├──────────────────────────────────────┤
│ Goal: Reliable data consistency      │
│                                      │
│ You'll build:                        │
│ • LWW conflict resolution            │
│ • Read repair mechanism              │
│ • Hinted handoff                     │
│ • Merkle tree anti-entropy           │
│ • Tombstone management               │
│                                      │
│ Key concepts:                        │
│ • Eventual consistency               │
│ • Conflict resolution                │
│ • Merkle trees                       │
│ • Background reconciliation          │
│                                      │
│ Difficulty: ⭐⭐⭐⭐⭐                  │
│ Estimated time: 2 weeks              │
└──────────────────────────────────────┘
```

### Phase 4: Observability
```
┌──────────────────────────────────────┐
│ 📊 PHASE 4: OBSERVABILITY            │
├──────────────────────────────────────┤
│ Goal: Monitoring and tooling         │
│                                      │
│ You'll build:                        │
│ • Prometheus metrics                 │
│ • OpenTelemetry tracing              │
│ • strange-cli (Bubble Tea)           │
│ • Structured logging                 │
│                                      │
│ Key concepts:                        │
│ • Metrics and monitoring             │
│ • Distributed tracing                │
│ • Terminal UIs                       │
│                                      │
│ Difficulty: ⭐⭐⭐☆☆                  │
│ Estimated time: 2 weeks              │
└──────────────────────────────────────┘
```

### Phase 5: Web Dashboard
```
┌──────────────────────────────────────┐
│ 🌐 PHASE 5: WEB DASHBOARD            │
├──────────────────────────────────────┤
│ Goal: Web-based management           │
│                                      │
│ You'll build:                        │
│ • Next.js dashboard                  │
│ • Hash ring visualization            │
│ • Key browser/editor                 │
│ • Real-time metrics                  │
│ • WebSocket updates                  │
│                                      │
│ Key concepts:                        │
│ • React/Next.js                      │
│ • Data visualization                 │
│ • WebSockets                         │
│                                      │
│ Difficulty: ⭐⭐⭐☆☆                  │
│ Estimated time: 2 weeks              │
└──────────────────────────────────────┘
```

### Phase 6: AI Features
```
┌──────────────────────────────────────┐
│ 🤖 PHASE 6: AI FEATURES              │
├──────────────────────────────────────┤
│ Goal: Intelligent query insights     │
│                                      │
│ You'll build:                        │
│ • Access pattern tracking            │
│ • Hot key detection                  │
│ • Anomaly detection                  │
│ • Prediction algorithms              │
│ • Insights API                       │
│                                      │
│ Key concepts:                        │
│ • Time series analysis               │
│ • Statistical anomaly detection      │
│ • Exponential decay                  │
│                                      │
│ Difficulty: ⭐⭐⭐⭐☆                  │
│ Estimated time: Ongoing              │
└──────────────────────────────────────┘
```

---

## Getting Started

Ready to begin? Head to [Phase 1: Foundation](manuals/01_foundation.md)!

---

*Happy building! 🚀*
