# StrangeDB

<div align="center">
  <pre>
███████╗████████╗██████╗  █████╗ ███╗   ██╗ ██████╗ ███████╗
██╔════╝╚══██╔══╝██╔══██╗██╔══██╗████╗  ██║██╔════╝ ██╔════╝
███████╗   ██║   ██████╔╝███████║██╔██╗ ██║██║  ███╗█████╗  
╚════██║   ██║   ██╔══██╗██╔══██║██║╚██╗██║██║   ██║██╔══╝  
███████║   ██║   ██║  ██║██║  ██║██║ ╚████║╚██████╔╝███████╗
╚══════╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═══╝ ╚═════╝ ╚══════╝
                                                         DB
  </pre>
  
  <strong>A highly-scalable distributed key-value store with peer-to-peer topology</strong>
  
  <br/>
  
  <em>Phase 3: Consistency & Reliability</em>
</div>

---

## 🎯 Overview

**StrangeDB** is a distributed key-value store featuring:
- Peer-to-peer architecture (no single point of failure)
- Consistent hashing with virtual nodes
- Configurable replication & quorum
- **Eventual consistency with automatic conflict resolution**
- **Self-healing with anti-entropy**

---

## 🚀 Quick Start

### Start a 3-Node Cluster

```bash
# Build and start
make build
./scripts/run_cluster.sh

# Or with Docker
docker-compose up -d
```

### Test Operations

```bash
# Set a key
curl -X POST http://localhost:9000/api/v1/kv \
  -H "Content-Type: application/json" \
  -d '{"key": "user:123", "value": "eyJuYW1lIjoiSm9obiJ9"}'

# Get with strong consistency
curl "http://localhost:9000/api/v1/kv/user:123?consistency=strong"

# Check cluster
curl http://localhost:9000/api/v1/cluster/status
```

---

## 🏗️ Architecture

```
Client → Any Node → Coordinator → Quorum Nodes → Response
                         ↓
                   Read Repair (if inconsistent)
                         ↓
                   Anti-Entropy (background sync)
```

---

## 🔄 Consistency Features

### Last-Write-Wins (LWW)
Conflicts are resolved automatically using Hybrid Logical Clock timestamps.

### Read Repair
Stale replicas are updated during read operations when inconsistencies are detected.

### Anti-Entropy
Background Merkle tree comparison ensures replicas converge over time.

### Hinted Handoff
Writes to temporarily unavailable nodes are queued and replayed on recovery.

---

## 📋 Current Phase: Consistency & Reliability

This version adds:
- ✅ LWW conflict resolution with HLC
- ✅ Read repair mechanism
- ✅ Hinted handoff for temporary failures
- ✅ Anti-entropy with Merkle trees
- ✅ Tombstone management
- ✅ Circuit breakers

---

## 🗺️ Roadmap

| Phase | Status | Description |
|-------|--------|-------------|
| Phase 1 | ✅ Complete | Single-node KV store |
| Phase 2 | ✅ Complete | Distributed cluster |
| **Phase 3** | 🔨 In Progress | Consistency & reliability |
| Phase 4 | ⏳ Planned | CLI & observability |
| Phase 5 | ⏳ Planned | Web dashboard |
| Phase 6 | ⏳ Planned | AI query patterns |

---

## 🔧 Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `STRANGE_REPLICATION_N` | `3` | Replication factor |
| `STRANGE_READ_QUORUM` | `2` | Read quorum (R) |
| `STRANGE_WRITE_QUORUM` | `2` | Write quorum (W) |
| `STRANGE_TOMBSTONE_TTL` | `24h` | Tombstone expiry |
| `STRANGE_ANTIENTROPY_INTERVAL` | `10m` | Sync interval |
| `STRANGE_HINT_TTL` | `1h` | Hinted handoff TTL |

---

## 📖 API Reference

### Key Operations (with consistency options)

```bash
# Get with default consistency
GET /api/v1/kv/{key}

# Get with specific quorum
GET /api/v1/kv/{key}?r=3

# Get with strong consistency
GET /api/v1/kv/{key}?consistency=strong
```

---

## 📄 License

Apache 2.0
