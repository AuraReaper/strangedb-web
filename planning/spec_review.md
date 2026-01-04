# StrangeDB Specification Review

Before starting the design document, I want to review your specifications and suggest additions or alternatives.

---

## ✅ Your Current Specifications

| # | Specification | Notes |
|---|---------------|-------|
| 1 | Pure Golang backend | ✅ Excellent choice - matches LimeDB |
| 2 | BadgerDB for initial stages | ✅ Great - better than PostgreSQL since it's embedded |
| 3 | Anti-entropy | ✅ For background sync (Merkle trees) |
| 4 | Last Write Wins (LWW) | ✅ Simple conflict resolution |
| 5 | Eventual consistency | ✅ Standard for AP systems |
| 6 | N=3, R=2, W=2 | ✅ Configurable quorum |
| 7 | Distributed | ✅ Core requirement |
| 8 | No indexing (KV store) | ✅ Correct for key-value |
| 9 | WAL | ✅ Already in BadgerDB! |
| 10 | Gossip Protocol | ✅ For cluster membership/failure detection |

---

## 🔧 Suggestions & Alternatives

### 1. **WAL Clarification**
> [!NOTE]
> BadgerDB already implements WAL internally. You don't need to implement it yourself unless you plan to replace BadgerDB with a custom storage engine in later phases (like LimeDB's Phase 4).

**Recommendation**: Skip custom WAL implementation. Focus on higher-level durability (replication).

---

### 2. **Consistent Hashing (Missing from your list)**
> [!IMPORTANT]
> LimeDB uses consistent hashing with virtual nodes for data distribution. This is essential for:
> - Determining which node "owns" a key
> - Minimal data movement when nodes join/leave
> - Load balancing across nodes

**Recommendation**: Add consistent hashing with virtual nodes (like LimeDB).

---

### 3. **Replication Strategy**
Your N=3, R=2, W=2 implies:
- **N=3**: Data replicated to 3 nodes
- **R=2**: Read from 2 nodes (read quorum)
- **W=2**: Write to 2 nodes (write quorum)

This gives you:
- Write availability: 2 of 3 nodes must be up
- Read availability: 2 of 3 nodes must be up
- Read-your-writes consistency: ✅ (R + W > N)

> [!TIP]
> Consider making these **configurable per request** (like DynamoDB) for flexibility:
> - Fast reads: R=1, W=2
> - Strong consistency: R=2, W=2
> - Fast writes: R=2, W=1

---

### 4. **Transactions - My Take**
> [!NOTE]
> You mentioned uncertainty about transactions. Here's my recommendation:

For a distributed KV store with eventual consistency:
- **Single-key operations**: Already atomic in BadgerDB ✅
- **Multi-key transactions**: Very complex in distributed systems (2PC, Paxos, Raft)

**Recommendation**: 
- **Core**: No multi-key transactions (keep it simple like Redis/DynamoDB)
- **Future Enhancement**: Optional "batch writes" to single node (not distributed transactions)

---

### 5. **Additional Components to Consider**

| Component | LimeDB Has | Recommendation for StrangeDB |
|-----------|-----------|------------------------------|
| **REPL/CLI** | ✅ TUI (Python) | ✅ Include - Go-native Bubble Tea |
| **Web UI** | ✅ Next.js | ✅ Include - for monitoring/visualization |
| **HTTP API** | ✅ FastHTTP | ✅ Include - primary client interface |
| **gRPC (inter-node)** | ❌ Planned | ⭐ Recommend - faster than HTTP for node-to-node |
| **Metrics/Telemetry** | ✅ OpenTelemetry | ✅ Include - essential for debugging |
| **Docker Support** | ✅ | ✅ Include - easy deployment |
| **Health Checks** | ✅ | ✅ Include - cluster monitoring |

---

### 6. **Missing: Partitioning Strategy**
How will you assign keys to nodes? Options:

| Strategy | Pros | Cons |
|----------|------|------|
| **Consistent Hashing** | Minimal rehashing, simple | May have hotspots |
| **Range Partitioning** | Sequential scans | Harder rebalancing |
| **Virtual Nodes (vnodes)** | Better distribution | More complexity |

**Recommendation**: Consistent hashing + virtual nodes (matches N=3 replication).

---

### 7. **Timestamps for LWW**
For Last-Write-Wins, you need:
- **Hybrid Logical Clocks (HLC)** or
- **Lamport Timestamps** or
- **Physical timestamps (simpler)**

> [!WARNING]
> Physical timestamps have clock drift issues. HLC is recommended for production systems.

**Recommendation**: Start with physical timestamps (simple), consider HLC for Phase 2+.

---

## 🤖 AI Feature Ideas (Future Enhancement)

Since you want a small AI feature to justify "Strange" in StrangeDB:

| Feature | Complexity | Description |
|---------|------------|-------------|
| **Smart Key Suggestion** | Low | Suggest similar keys based on prefix matching |
| **Query Pattern Learning** | Medium | Predict hot keys, pre-warm cache |
| **Anomaly Detection** | Medium | Detect unusual read/write patterns |
| **Natural Language Queries** | High | "Find all users who signed up today" |
| **Auto-TTL Prediction** | Medium | Suggest TTL based on key access patterns |
| **Embedding-based KV** | High | Vector similarity search (like Pinecone) |

> I'll propose these in the design doc's "Future Improvements" section. Let me know which interests you!

---

## 📋 Summary of Recommended Changes

### Add to Core Design:
1. ✅ Consistent hashing with virtual nodes
2. ✅ Node discovery & cluster membership via gossip
3. ✅ HTTP API (FastHTTP) for client communication
4. ✅ CLI/REPL (Go-native with Bubble Tea)
5. ✅ Web UI for monitoring (Next.js like LimeDB)
6. ✅ Configurable quorum (N, R, W per request)
7. ✅ OpenTelemetry for metrics
8. ✅ Docker deployment support

### Keep Simple for Core (Defer to Future):
1. ⏳ Custom WAL (BadgerDB handles it)
2. ⏳ Multi-key transactions
3. ⏳ HLC timestamps (use physical first)
4. ⏳ gRPC inter-node communication
5. ⏳ Custom LSM storage engine

---

## ❓ Questions for You

1. **AI Feature**: Which AI feature(s) interest you most from the list above?

2. **Inter-node Communication**: 
   - HTTP (simpler, like LimeDB currently) 
   - gRPC (faster, more complex)
   - Start HTTP → migrate to gRPC later?

3. **TUI Technology**:
   - Python (like LimeDB) - separate process
   - Go with Bubble Tea - single binary
   - Both?

4. **Replication Confirmation**: N=3, R=2, W=2 as **default** but configurable per-request?

5. **Scope Confirmation**: Do you want prefix scans/range queries, or pure key-value (get/set/delete only)?

6. **Naming**: Any specific naming conventions you prefer? (e.g., `strange-cli`, `strangedb-server`, etc.)

---

Once you confirm these, I'll proceed with the detailed design document following LimeDB's structured approach!
