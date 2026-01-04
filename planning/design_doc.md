# StrangeDB Design Document

<div align="center">
  <h2>🔮 StrangeDB</h2>
  <p><strong>A distributed key-value store with peer-to-peer topology and AI-powered query insights</strong></p>
</div>

---

## Overview

**StrangeDB** is a highly-scalable, distributed key-value store built in pure Go. It features peer-to-peer architecture, consistent hashing with virtual nodes, and eventual consistency with configurable quorum semantics.

What makes it "strange"? An integrated AI-powered query pattern learning system that provides intelligent caching hints and access pattern insights.

### Design Philosophy
- **Simplicity First** - Start simple, iterate to complex
- **Pure Go** - Single binary deployment, no external dependencies at runtime
- **Production Ready** - Built with observability, monitoring, and operational excellence in mind
- **Learning Platform** - Well-documented for understanding distributed systems concepts

---

## Core Specifications

| Specification | Value | Notes |
|---------------|-------|-------|
| **Language** | Go 1.21+ | Pure Go, single binary |
| **Storage Engine** | BadgerDB (Phase 1-3) | Embedded KV with built-in WAL |
| **Consistency** | Eventual | AP in CAP theorem |
| **Conflict Resolution** | Last-Write-Wins (LWW) | Using HLC timestamps |
| **Replication Factor (N)** | 3 (configurable) | Data copied to N nodes |
| **Read Quorum (R)** | 2 (configurable) | Reads from R replicas |
| **Write Quorum (W)** | 2 (configurable) | Writes to W replicas |
| **Partitioning** | Consistent Hashing | With virtual nodes (vnodes) |
| **Cluster Membership** | Gossip Protocol | Failure detection & discovery |
| **Inter-node Communication** | gRPC | High-performance binary protocol |
| **Client API** | HTTP/REST | JSON-based, simple integration |
| **Timestamps** | Hybrid Logical Clock (HLC) | Handles clock drift |

---

## Architecture

### High-Level System Architecture

```
                                    ┌──────────────────────────────────────────┐
                                    │              Client Layer                │
                                    │  ┌─────────┐ ┌─────────┐ ┌────────────┐  │
                                    │  │ HTTP    │ │ strange │ │   Web UI   │  │
                                    │  │ Client  │ │   -cli  │ │ Dashboard  │  │
                                    │  └────┬────┘ └────┬────┘ └─────┬──────┘  │
                                    └───────┼──────────┼─────────────┼─────────┘
                                            │          │             │
                                            ▼          ▼             ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                                 StrangeDB Cluster                                    │
│                                                                                      │
│  ┌─────────────────┐      ┌─────────────────┐      ┌─────────────────┐              │
│  │    Node 1       │◄────►│    Node 2       │◄────►│    Node 3       │              │
│  │   :9001         │      │   :9002         │      │   :9003         │              │
│  │                 │      │                 │      │                 │              │
│  │ ┌─────────────┐ │      │ ┌─────────────┐ │      │ ┌─────────────┐ │              │
│  │ │ HTTP Server │ │      │ │ HTTP Server │ │      │ │ HTTP Server │ │              │
│  │ └──────┬──────┘ │      │ └──────┬──────┘ │      │ └──────┬──────┘ │              │
│  │        │        │      │        │        │      │        │        │              │
│  │ ┌──────▼──────┐ │      │ ┌──────▼──────┐ │      │ ┌──────▼──────┐ │              │
│  │ │  Coordinator │ │      │ │  Coordinator │ │      │ │  Coordinator │ │              │
│  │ └──────┬──────┘ │      │ └──────┬──────┘ │      │ └──────┬──────┘ │              │
│  │        │        │      │        │        │      │        │        │              │
│  │ ┌──────▼──────┐ │      │ ┌──────▼──────┐ │      │ ┌──────▼──────┐ │              │
│  │ │ Hash Ring   │ │      │ │ Hash Ring   │ │      │ │ Hash Ring   │ │              │
│  │ └──────┬──────┘ │      │ └──────┬──────┘ │      │ └──────┬──────┘ │              │
│  │        │        │◄─────gRPC─────┼────────gRPC────►       │        │              │
│  │ ┌──────▼──────┐ │      │ ┌──────▼──────┐ │      │ ┌──────▼──────┐ │              │
│  │ │  Gossiper   │◄├──────┼─┤  Gossiper   │◄├──────┼─┤  Gossiper   │ │              │
│  │ └──────┬──────┘ │      │ └──────┬──────┘ │      │ └──────┬──────┘ │              │
│  │        │        │      │        │        │      │        │        │              │
│  │ ┌──────▼──────┐ │      │ ┌──────▼──────┐ │      │ ┌──────▼──────┐ │              │
│  │ │  BadgerDB   │ │      │ │  BadgerDB   │ │      │ │  BadgerDB   │ │              │
│  │ └─────────────┘ │      │ └─────────────┘ │      │ └─────────────┘ │              │
│  └─────────────────┘      └─────────────────┘      └─────────────────┘              │
│                                                                                      │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

### Component Details

#### 1. HTTP Server Layer
- Handles client requests (GET, SET, DELETE)
- REST API with JSON payloads
- Health check endpoints
- Metrics exposure for Prometheus

#### 2. Coordinator
- Routes requests to appropriate nodes based on hash ring
- Manages quorum reads/writes
- Handles timeout and retry logic
- Aggregates responses for read repair

#### 3. Hash Ring (Consistent Hashing)
- MD5-based hashing with virtual nodes
- Each physical node has 150 virtual nodes (configurable)
- Binary search for O(log n) key lookups
- Automatic rebalancing on topology changes

#### 4. Gossiper
- SWIM-based gossip protocol
- Periodic heartbeats (every 1 second)
- Failure detection (suspect after 5 missed heartbeats)
- Cluster membership state propagation

#### 5. Storage Engine (BadgerDB)
- Embedded key-value store
- LSM-tree based with built-in compaction
- ACID transactions for single node
- Built-in value log for large values

---

## Data Model

### Key-Value Structure

```go
type Record struct {
    Key       string    // User-provided key
    Value     []byte    // User-provided value (opaque bytes)
    Timestamp HLC       // Hybrid Logical Clock for LWW
    Tombstone bool      // Soft delete marker
    Version   uint64    // Version counter for optimistic locking
}

type HLC struct {
    WallTime  int64  // Physical timestamp (nanoseconds)
    Logical   uint32 // Logical counter for same wall time
    NodeID    string // Node that generated this timestamp
}
```

### Key Encoding (BadgerDB)
```
Format: [prefix][key]
Data Key:    d:<user_key>
Metadata:    m:<user_key>
Tombstone:   t:<user_key>
```

---

## API Design

### HTTP REST API

#### Set a Key
```http
POST /api/v1/kv
Content-Type: application/json

{
    "key": "user:12345",
    "value": "eyJuYW1lIjoiSm9obiJ9"  // base64 encoded
}
```

**Response:**
```json
{
    "success": true,
    "key": "user:12345",
    "version": 1,
    "timestamp": "2024-01-15T10:30:00.123456789Z",
    "replicas_acked": 2
}
```

#### Get a Key
```http
GET /api/v1/kv/{key}
```

**Query Parameters:**
- `r=1|2|3` - Read quorum (default: 2)
- `consistency=eventual|strong` - Consistency level

**Response:**
```json
{
    "key": "user:12345",
    "value": "eyJuYW1lIjoiSm9obiJ9",
    "version": 1,
    "timestamp": "2024-01-15T10:30:00.123456789Z",
    "node": "http://localhost:9001"
}
```

#### Delete a Key
```http
DELETE /api/v1/kv/{key}
```

**Response:**
```json
{
    "success": true,
    "key": "user:12345",
    "tombstone_created": true
}
```

#### Cluster Status
```http
GET /api/v1/cluster/status
```

**Response:**
```json
{
    "node_id": "node-1",
    "status": "healthy",
    "peers": [
        {"id": "node-2", "url": "http://localhost:9002", "status": "alive"},
        {"id": "node-3", "url": "http://localhost:9003", "status": "alive"}
    ],
    "ring": {
        "total_nodes": 3,
        "virtual_nodes": 450,
        "distribution": {"node-1": 33.2, "node-2": 33.5, "node-3": 33.3}
    }
}
```

#### Health Check
```http
GET /health
```

**Response:**
```json
{
    "status": "healthy",
    "uptime_seconds": 3600,
    "storage": "ok",
    "gossip": "ok"
}
```

---

## Distributed Systems Concepts

### Consistent Hashing with Virtual Nodes

```
Hash Ring (0 to 2^64-1)
           0°
           │
    ┌──────┴──────┐
    │   vnode-1-0 │ ◄── Node 1
    │   vnode-2-0 │ ◄── Node 2
    │   vnode-3-0 │ ◄── Node 3
   90°            270°
    │   vnode-1-1 │ ◄── Node 1
    │   vnode-2-1 │ ◄── Node 2
    │   ...       │
    └──────┬──────┘
          180°

Key "user:123" → hash → lands on vnode-2-5 → Node 2 is primary
Replicas: Next N-1 distinct physical nodes clockwise
```

### Quorum Operations

```
Write Path (W=2):
┌────────┐     ┌────────┐     ┌────────┐
│ Client │────►│ Node 1 │────►│ Node 2 │  ✓ Ack
│        │     │(coord) │────►│ Node 3 │  ✓ Ack
└────────┘     └────────┘     └────────┘
                   │
                   ▼
              Return success when W=2 acks received

Read Path (R=2):
┌────────┐     ┌────────┐     ┌────────┐
│ Client │◄────│ Node 1 │◄────│ Node 2 │  Response 1
│        │     │(coord) │◄────│ Node 3 │  Response 2
└────────┘     └────────┘     └────────┘
                   │
                   ▼
              Return latest by HLC timestamp
              (Trigger read repair if inconsistent)
```

### Gossip Protocol (SWIM-based)

```
Every 1 second:
┌────────┐                    ┌────────┐
│ Node 1 │───── SYN ─────────►│ Node 2 │
│        │     (digests)      │        │
│        │◄──── ACK ──────────│        │
│        │     (delta)        │        │
│        │───── ACK2 ────────►│        │
│        │     (updates)      │        │
└────────┘                    └────────┘

Failure Detection:
- Heartbeat timeout: 5 seconds
- Suspect state: 3 failed heartbeats
- Dead state: 10 seconds in suspect
- Tombstone cleanup: 1 hour
```

### Last-Write-Wins with HLC

```go
func CompareHLC(a, b HLC) int {
    if a.WallTime != b.WallTime {
        return int(a.WallTime - b.WallTime)
    }
    if a.Logical != b.Logical {
        return int(a.Logical - b.Logical)
    }
    return strings.Compare(a.NodeID, b.NodeID)
}

// Winner: Higher wall time, then higher logical, then node ID tiebreaker
```

### Anti-Entropy (Background Sync)

```
Merkle Tree Comparison:
┌────────────────────────────────────────┐
│           Root Hash                    │
│              │                         │
│     ┌────────┴────────┐                │
│     │                 │                │
│  Hash(0-50%)      Hash(50-100%)        │
│     │                 │                │
│  ┌──┴──┐           ┌──┴──┐             │
│  │     │           │     │             │
│ 0-25  25-50      50-75  75-100         │
└────────────────────────────────────────┘

Process:
1. Exchange root hashes
2. If different, exchange child hashes
3. Recursively find differing key ranges
4. Exchange only differing keys
```

---

## Roadmap

### Phase 1: Foundation ✴️
**Goal:** Single-node key-value store with core infrastructure

- [ ] Project structure setup
- [ ] BadgerDB integration with proper encoding
- [ ] HLC (Hybrid Logical Clock) implementation
- [ ] Basic HTTP API (GET/SET/DELETE)
- [ ] Configuration management (env vars, flags)
- [ ] Logging with structured output (zerolog)
- [ ] Health check endpoint
- [ ] Docker containerization
- [ ] Unit tests for storage layer

**Deliverables:**
- Single-node StrangeDB running with HTTP API
- Docker image for easy deployment
- Basic test coverage (>60%)

---

### Phase 2: Distributed Core ✴️
**Goal:** Multi-node cluster with data distribution

- [ ] Consistent hashing with virtual nodes
- [ ] Node-to-node gRPC communication
- [ ] Gossip protocol (SWIM-based)
- [ ] Cluster membership management
- [ ] Replication (N=3 configurable)
- [ ] Quorum reads/writes (R, W configurable)
- [ ] Request forwarding/coordination
- [ ] Cluster startup scripts

**Deliverables:**
- 3-node cluster running locally
- Automatic request routing
- Node failure detection

---

### Phase 3: Consistency & Reliability ✴️
**Goal:** Production-ready consistency guarantees

- [ ] Last-Write-Wins conflict resolution
- [ ] Read repair mechanism
- [ ] Hinted handoff for temporary failures
- [ ] Anti-entropy with Merkle trees
- [ ] Tombstone management with TTL
- [ ] Connection pooling and circuit breakers
- [ ] Graceful shutdown with data sync
- [ ] Integration tests for consistency

**Deliverables:**
- Consistent data under network partitions
- Self-healing cluster
- Comprehensive test suite

---

### Phase 4: Observability & Operations ✴️
**Goal:** Production observability and tooling

- [ ] OpenTelemetry integration (traces, metrics)
- [ ] Prometheus metrics endpoint
- [ ] `strange-cli` - Terminal UI with Bubble Tea
  - Cluster status view
  - Key-value operations
  - Node health visualization
  - ASCII art logo on startup
- [ ] Log aggregation support (JSON structured logs)
- [ ] Performance benchmarking tools
- [ ] Operational documentation

**Deliverables:**
- Full observability stack
- Beautiful terminal client
- Runbooks for common operations

---

### Phase 4.5: DevOps & Infrastructure ✴️
**Goal:** CI/CD pipelines, infrastructure as code, and deployment automation

- [ ] GitHub Actions - CI pipeline (tests, linting, builds)
- [ ] GitHub Actions - Release automation (auto-tagging, changelogs)
- [ ] Docker image publishing (Docker Hub, GHCR)
- [ ] Multi-arch builds (amd64, arm64)
- [ ] Terraform infrastructure (DigitalOcean/AWS/GCP)
- [ ] Kubernetes manifests (StatefulSet, Services, ConfigMaps)
- [ ] ArgoCD GitOps deployment
- [ ] Helm chart (optional)

**Deliverables:**
- Automated CI/CD pipelines
- One-click infrastructure provisioning
- GitOps deployment workflow

---

### Phase 5: Web Dashboard & Experience ✴️
**Goal:** Web-based monitoring and management

- [ ] Web UI (Next.js)
  - Real-time cluster topology
  - Hash ring visualization
  - Key browser/editor
  - Metrics dashboard
  - Node health cards
- [ ] WebSocket for live updates
- [ ] API documentation (OpenAPI/Swagger)
- [ ] Docker Compose for full stack

**Deliverables:**
- Production-ready web dashboard
- API documentation
- One-command deployment

---

### Phase 6: Advanced Features 🚀 (Future)
**Goal:** AI integration and advanced capabilities

- [ ] **Query Pattern Learning (AI)**
  - Track access patterns per key prefix
  - ML model for hot key prediction
  - Automatic cache warming hints
  - Anomaly detection for unusual patterns
- [ ] Custom storage engine (LSM tree from scratch)
- [ ] Cross-datacenter replication
- [ ] Compression (LZ4/Snappy)
- [ ] Multi-level caching
- [ ] Vector similarity search integration

---

## Project Structure

```
strangedb/
├── cmd/
│   ├── strangedb/
│   │   └── main.go              # Server entry point
│   └── strange-cli/
│       └── main.go              # CLI entry point
│
├── internal/
│   ├── config/
│   │   └── config.go            # Configuration management
│   │
│   ├── storage/
│   │   ├── storage.go           # Storage interface
│   │   ├── badger.go            # BadgerDB implementation
│   │   ├── encoding.go          # Key/value encoding
│   │   └── storage_test.go
│   │
│   ├── hlc/
│   │   ├── clock.go             # Hybrid Logical Clock
│   │   └── clock_test.go
│   │
│   ├── ring/
│   │   ├── ring.go              # Consistent hash ring
│   │   ├── vnode.go             # Virtual node management
│   │   └── ring_test.go
│   │
│   ├── gossip/
│   │   ├── gossiper.go          # Gossip protocol
│   │   ├── membership.go        # Cluster membership
│   │   ├── detector.go          # Failure detection
│   │   └── gossip_test.go
│   │
│   ├── coordinator/
│   │   ├── coordinator.go       # Request coordination
│   │   ├── quorum.go            # Quorum logic
│   │   └── repair.go            # Read repair
│   │
│   ├── transport/
│   │   ├── grpc/
│   │   │   ├── server.go        # gRPC server
│   │   │   ├── client.go        # gRPC client
│   │   │   └── proto/
│   │   │       └── node.proto   # Protobuf definitions
│   │   └── http/
│   │       ├── server.go        # HTTP server
│   │       ├── handlers.go      # API handlers
│   │       └── middleware.go    # Logging, metrics
│   │
│   ├── antientropy/
│   │   ├── merkle.go            # Merkle tree
│   │   ├── sync.go              # Background sync
│   │   └── merkle_test.go
│   │
│   ├── node/
│   │   ├── node.go              # Node lifecycle
│   │   └── state.go             # Node state machine
│   │
│   └── telemetry/
│       ├── metrics.go           # Prometheus metrics
│       └── tracing.go           # OpenTelemetry tracing
│
├── pkg/
│   └── client/
│       └── client.go            # Go client library
│
├── web/                         # Next.js web dashboard
│   ├── src/
│   ├── package.json
│   └── README.md
│
├── cli/                         # Bubble Tea CLI
│   ├── main.go
│   ├── views/
│   └── README.md
│
├── scripts/
│   ├── run_cluster.sh           # Start local cluster
│   └── benchmark.sh             # Performance tests
│
├── deployments/
│   ├── docker/
│   │   └── Dockerfile
│   └── docker-compose.yml
│
├── docs/
│   └── api.md                   # API documentation
│
├── go.mod
├── go.sum
├── Makefile
└── README.md
```

---

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `STRANGE_NODE_ID` | auto-generated | Unique node identifier |
| `STRANGE_HTTP_PORT` | `9000` | HTTP API port |
| `STRANGE_GRPC_PORT` | `9001` | gRPC inter-node port |
| `STRANGE_DATA_DIR` | `./data` | BadgerDB data directory |
| `STRANGE_SEEDS` | `` | Comma-separated seed node URLs |
| `STRANGE_REPLICATION_N` | `3` | Replication factor |
| `STRANGE_READ_QUORUM` | `2` | Default read quorum |
| `STRANGE_WRITE_QUORUM` | `2` | Default write quorum |
| `STRANGE_VNODES` | `150` | Virtual nodes per physical node |
| `STRANGE_LOG_LEVEL` | `info` | Log level (debug/info/warn/error) |

### Command Line Flags

```bash
strangedb \
  --node-id node-1 \
  --http-port 9000 \
  --grpc-port 9001 \
  --data-dir ./data/node-1 \
  --seeds "localhost:9001,localhost:9002" \
  --replication 3 \
  --read-quorum 2 \
  --write-quorum 2
```

---

## Future Improvements: AI Query Pattern Learning

### Overview
The AI feature that makes StrangeDB "strange" - intelligent query pattern analysis.

### Proposed Features

#### 1. Access Pattern Tracking
```go
type PatternTracker struct {
    KeyPrefix    string
    AccessCount  int64
    LastAccess   time.Time
    ReadRatio    float64  // reads / (reads + writes)
    BurstScore   float64  // sudden access spikes
}
```

#### 2. Hot Key Prediction
- Track key access frequency with exponential decay
- Predict likely-to-be-accessed keys in next time window
- Provide cache warming hints to operators

#### 3. Anomaly Detection
- Detect unusual access patterns (potential security issues)
- Alert on sudden traffic spikes to specific key ranges
- Identify potential hot spots before they cause issues

#### 4. Query Insights API
```http
GET /api/v1/insights/patterns

{
    "hot_keys": [
        {"prefix": "session:", "score": 0.95, "predicted_qps": 1500},
        {"prefix": "user:123", "score": 0.87, "predicted_qps": 200}
    ],
    "cold_keys": [
        {"prefix": "audit:", "last_access": "2024-01-01"}
    ],
    "anomalies": [
        {"prefix": "admin:", "type": "burst", "severity": "high"}
    ]
}
```

### Implementation Phases
1. **Data Collection** - Track access patterns in memory
2. **Simple Heuristics** - Moving averages, decay functions
3. **ML Model** - Time series prediction for hot keys
4. **Real-time Alerts** - Anomaly detection integration

---

## Tech Stack Summary

| Component | Technology | Justification |
|-----------|------------|---------------|
| **Language** | Go 1.21+ | Performance, simplicity, single binary |
| **Storage** | BadgerDB | Embedded LSM, transactional, pure Go |
| **Inter-node** | gRPC + Protobuf | Fast binary protocol, streaming |
| **Client API** | HTTP/REST | Universal compatibility |
| **HTTP Server** | Fiber or Gin | High performance, middleware |
| **Serialization** | Protocol Buffers | Efficient, typed, backwards compatible |
| **CLI** | Bubble Tea | Beautiful TUI, pure Go |
| **Web UI** | Next.js 14 | Modern React, SSR, great DX |
| **Metrics** | Prometheus | Industry standard |
| **Tracing** | OpenTelemetry | Vendor-neutral observability |
| **Logging** | zerolog | Fast structured logging |

---

## Inspiration & References

StrangeDB draws inspiration from:
- **Amazon DynamoDB** - Consistent hashing, quorum, eventual consistency
- **Apache Cassandra** - Gossip protocol, anti-entropy, LWW
- **Redis** - Simple API, operational ease
- **LimeDB** - Project structure, phased development approach
- **etcd** - Go ecosystem patterns

### Resources
- [Amazon Dynamo Paper](https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf)
- [Consistent Hashing Explained](https://www.toptal.com/big-data/consistent-hashing)
- [SWIM Gossip Protocol](https://www.cs.cornell.edu/projects/Quicksilver/public_pdfs/SWIM.pdf)
- [CAP Theorem](https://hazelcast.com/foundations/distributed-computing/cap-theorem/)
- [Hybrid Logical Clocks](https://cse.buffalo.edu/tech-reports/2014-04.pdf)

---

## Success Metrics

| Metric | Target |
|--------|--------|
| **Latency (p99)** | < 10ms for local reads |
| **Throughput** | > 10K ops/sec per node |
| **Availability** | 99.9% with 3-node cluster |
| **Recovery Time** | < 30s for node failure detection |
| **Test Coverage** | > 70% for core packages |

---

## Timeline Estimate

| Phase | Duration | Cumulative |
|-------|----------|------------|
| Phase 1: Foundation | 2 weeks | 2 weeks |
| Phase 2: Distributed Core | 3 weeks | 5 weeks |
| Phase 3: Consistency | 2 weeks | 7 weeks |
| Phase 4: Observability | 2 weeks | 9 weeks |
| Phase 5: Web Dashboard | 2 weeks | 11 weeks |
| Phase 6: AI Features | Ongoing | - |

---

*Built with ❤️ as a learning project for distributed systems*
