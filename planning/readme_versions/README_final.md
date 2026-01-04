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
  
  <strong>A highly-scalable distributed key-value store with peer-to-peer topology and AI-powered query insights</strong>
  
  <br/>
  
  [![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
  [![Go Version](https://img.shields.io/badge/go-1.21+-00ADD8.svg)](https://go.dev/)
  
  <br/>
  
  [Documentation](docs/) · [API Reference](docs/api.md) · [Web Dashboard](#-web-dashboard) · [CLI](#-strange-cli)
</div>

---

## 🎯 Overview

**StrangeDB** is a highly-scalable distributed key-value store built for learning distributed systems concepts while being production-ready.

### Key Features
- 🌐 **Peer-to-peer architecture** - No single point of failure
- 🔄 **Consistent hashing** - Minimal data movement on scaling
- 📊 **Configurable quorum** - Tune N, R, W per request
- ⚡ **Eventual consistency** - Last-write-wins conflict resolution
- 🔮 **AI insights** - Query pattern learning and hot key prediction
- 🖥️ **Beautiful UIs** - Web dashboard & terminal CLI

### What makes it "Strange"?
AI-powered query pattern learning that predicts hot keys and detects anomalies.

---

## 🚀 Quick Start

### One-Command Deployment

```bash
# Start full stack (3-node cluster + Web UI)
docker-compose -f docker-compose.full.yml up -d

# Access:
# - API: http://localhost:9000
# - Web Dashboard: http://localhost:3000
# - Metrics: http://localhost:9000/metrics
```

### From Source

```bash
# Build
make build

# Start cluster
./scripts/run_cluster.sh

# Install CLI
go install ./cmd/strange-cli
```

### Test the API

```bash
# Set a key
curl -X POST http://localhost:9000/api/v1/kv \
  -H "Content-Type: application/json" \
  -d '{"key": "user:123", "value": "eyJuYW1lIjoiSm9obiJ9"}'

# Get a key
curl http://localhost:9000/api/v1/kv/user:123

# Delete a key
curl -X DELETE http://localhost:9000/api/v1/kv/user:123

# Cluster status
curl http://localhost:9000/api/v1/cluster/status
```

---

## 🏗️ Architecture

```
         Client App
              |
              | Can connect to ANY node
              |
    +---------+---------+---------+
    |         |         |         |
    v         v         v         v
+-------+  +-------+  +-------+
| Node 1|  | Node 2|  | Node 3|  
|:9000  |  |:9001  |  |:9002  |  
|       |  |       |  |       |  
| Routes|<-| Routes|<-| Routes|  Each node can:
| to    |->| to    |->| to    |  - Handle requests locally
| peers |  | peers |  | peers |  - Route to correct peer
+-------+  +-------+  +-------+  - No single point of failure
    |          |          |
+-------+  +-------+  +-------+
|BadgerDB| |BadgerDB| |BadgerDB|
+-------+  +-------+  +-------+
```

### Design Principles
- **Simplicity First** - Start simple, evolve to complex
- **Horizontal Scaling** - Add nodes to scale
- **Predictable Routing** - Same key → same node
- **Self-Healing** - Auto-recovery from failures

---

## 🌐 Web Dashboard

Modern web interface for cluster management and monitoring.

### Features
- 📊 Real-time metrics dashboard
- 🔮 Hash ring visualization
- 🗂️ Key browser/editor
- 🏥 Cluster health monitoring
- 📈 Performance graphs

Access at `http://localhost:3000` when running with Docker Compose.

---

## 📊 strange-cli

Beautiful terminal client built with Bubble Tea.

```bash
# Install
go install ./cmd/strange-cli

# Connect to cluster
strange-cli --urls localhost:9000,localhost:9001,localhost:9002
```

```
╔═══════════════════════════════════════════════════════════════════╗
║   ███████╗████████╗██████╗  █████╗ ███╗   ██╗ ██████╗ ███████╗    ║
║   ██╔════╝╚══██╔══╝██╔══██╗██╔══██╗████╗  ██║██╔════╝ ██╔════╝    ║
║   ███████╗   ██║   ██████╔╝███████║██╔██╗ ██║██║  ███╗█████╗      ║
║   ╚════██║   ██║   ██╔══██╗██╔══██║██║╚██╗██║██║   ██║██╔══╝      ║
║   ███████║   ██║   ██║  ██║██║  ██║██║ ╚████║╚██████╔╝███████╗    ║
║   ╚══════╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═══╝ ╚═════╝ ╚══════╝    ║
║                                                         DB v1.0.0  ║
╠═══════════════════════════════════════════════════════════════════╣
║  [Cluster]  [Keys]  [Metrics]  [Insights]  [Help]        [q] Quit  ║
╠═══════════════════════════════════════════════════════════════════╣
║   ● node-1  localhost:9000  [HEALTHY]   Keys: 1,234                ║
║   ● node-2  localhost:9001  [HEALTHY]   Keys: 1,198                ║
║   ● node-3  localhost:9002  [HEALTHY]   Keys: 1,245                ║
╚═══════════════════════════════════════════════════════════════════╝
```

---

## 📖 API Reference

### Key Operations

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/kv` | Set key-value |
| `GET` | `/api/v1/kv/{key}` | Get value |
| `DELETE` | `/api/v1/kv/{key}` | Delete key |

### Cluster Operations

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/cluster/status` | Cluster health |
| `GET` | `/api/v1/cluster/ring` | Hash ring info |
| `GET` | `/health` | Node health |
| `GET` | `/metrics` | Prometheus metrics |

### AI Insights

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/insights/hot-keys` | Hot keys |
| `GET` | `/api/v1/insights/patterns` | Access patterns |
| `GET` | `/api/v1/insights/anomalies` | Detected anomalies |

See [docs/api.md](docs/api.md) for full documentation.

---

## 🔧 Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `STRANGE_NODE_ID` | auto | Unique node ID |
| `STRANGE_HTTP_PORT` | `9000` | HTTP API port |
| `STRANGE_GRPC_PORT` | `9001` | gRPC inter-node port |
| `STRANGE_DATA_DIR` | `./data` | Data directory |
| `STRANGE_SEEDS` | `` | Seed node URLs |
| `STRANGE_REPLICATION_N` | `3` | Replication factor |
| `STRANGE_READ_QUORUM` | `2` | Read quorum (R) |
| `STRANGE_WRITE_QUORUM` | `2` | Write quorum (W) |
| `STRANGE_LOG_LEVEL` | `info` | Log level |

---

## 🗺️ Roadmap

| Phase | Status | Description |
|-------|--------|-------------|
| Phase 1 | ✅ Complete | Single-node KV store |
| Phase 2 | ✅ Complete | Distributed cluster |
| Phase 3 | ✅ Complete | Consistency & reliability |
| Phase 4 | ✅ Complete | CLI & observability |
| Phase 5 | ✅ Complete | Web dashboard |
| Phase 6 | 🔨 In Progress | AI query patterns |

---

## 🛠️ Tech Stack

| Component | Technology |
|-----------|------------|
| Language | Go 1.21+ |
| Storage | BadgerDB |
| Inter-node | gRPC + Protobuf |
| HTTP | Fiber/Gin |
| CLI | Bubble Tea |
| Web UI | Next.js 14 |
| Metrics | Prometheus |
| Tracing | OpenTelemetry |

---

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing`)
3. Commit changes (`git commit -m "Add amazing feature"`)
4. Push to branch (`git push origin feature/amazing`)
5. Open a Pull Request

---

## 📚 Resources

- [Amazon Dynamo Paper](https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf)
- [Consistent Hashing](https://www.toptal.com/big-data/consistent-hashing)
- [SWIM Gossip Protocol](https://www.cs.cornell.edu/projects/Quicksilver/public_pdfs/SWIM.pdf)
- [CAP Theorem](https://hazelcast.com/foundations/distributed-computing/cap-theorem/)

---

## 📄 License

Apache 2.0 - see [LICENSE](LICENSE)

---

<div align="center">
  <strong>Built with ❤️ for learning distributed systems</strong>
  
  <br/><br/>
  
  ⭐ Star the repo if you find it useful!
</div>
