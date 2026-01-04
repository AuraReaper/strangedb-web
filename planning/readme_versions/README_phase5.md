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
  
  <em>Phase 5: Web Dashboard</em>
  
  <br/><br/>
  
  [Documentation](docs/) · [API Reference](docs/api.md) · [Web Dashboard](#-web-dashboard)
</div>

---

## 🎯 Overview

**StrangeDB** is a distributed key-value store featuring:
- Peer-to-peer architecture (no single point of failure)
- Consistent hashing with virtual nodes
- Configurable replication & quorum (N=3, R=2, W=2)
- Eventual consistency with automatic conflict resolution
- Full observability with Prometheus & OpenTelemetry
- **Beautiful Web Dashboard for monitoring**
- Terminal UI (strange-cli)

---

## 🚀 Quick Start

### One-Command Deployment

```bash
# Start full stack (DB + Web UI)
docker-compose -f docker-compose.full.yml up -d

# Access:
# - API: http://localhost:9000
# - Web Dashboard: http://localhost:3000
```

### Access Points

| Service | URL | Description |
|---------|-----|-------------|
| Node 1 API | http://localhost:9000 | REST API |
| Node 2 API | http://localhost:9001 | REST API |
| Node 3 API | http://localhost:9002 | REST API |
| **Web Dashboard** | http://localhost:3000 | Monitoring UI |
| Prometheus | http://localhost:9090 | Metrics |

---

## 🌐 Web Dashboard

Modern web interface for cluster management:

### Features
- 📊 **Real-time metrics** - Request rate, latency, storage
- 🔮 **Hash ring visualization** - See key distribution
- 🗂️ **Key browser** - Browse, edit, delete keys
- 🏥 **Cluster health** - Node status and topology
- 📈 **Performance graphs** - Live charts

### Screenshots

```
┌─────────────────────────────────────────────────────────────────┐
│  🔮 StrangeDB Dashboard                        ○ Connected  🌙  │
├───────────┬─────────────────────────────────────────────────────┤
│           │  Cluster Health                                     │
│ Dashboard │  ┌───────────────────────────────────────────┐      │
│ Cluster   │  │  ● Healthy   3/3 nodes   12,456 keys     │      │
│ Ring      │  └───────────────────────────────────────────┘      │
│ Keys      │                                                     │
│ Metrics   │  Request Rate            Latency (p99)              │
│           │  ┌──────────────┐        ┌──────────────┐           │
│           │  │    ╱╲  ╱╲    │        │ ▓▓▓▓▓▓▓▓░░░ │           │
│           │  │ ──╱  ╲╱  ╲── │        │   4.2ms     │           │
│           │  └──────────────┘        └──────────────┘           │
└───────────┴─────────────────────────────────────────────────────┘
```

---

## 📊 strange-cli

Terminal-based cluster management:

```bash
# Install
go install ./cmd/strange-cli

# Connect
strange-cli --urls localhost:9000
```

---

## 📖 API Reference

Full API documentation available at `/api-docs` or see [docs/api.md](docs/api.md).

### Quick Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/kv` | Set key |
| `GET` | `/api/v1/kv/{key}` | Get key |
| `DELETE` | `/api/v1/kv/{key}` | Delete key |
| `GET` | `/api/v1/cluster/status` | Cluster info |
| `GET` | `/api/v1/cluster/ring` | Hash ring |
| `GET` | `/health` | Health check |
| `GET` | `/metrics` | Prometheus metrics |

---

## 🗺️ Roadmap

| Phase | Status | Description |
|-------|--------|-------------|
| Phase 1 | ✅ Complete | Single-node KV store |
| Phase 2 | ✅ Complete | Distributed cluster |
| Phase 3 | ✅ Complete | Consistency & reliability |
| Phase 4 | ✅ Complete | CLI & observability |
| **Phase 5** | 🔨 In Progress | Web dashboard |
| Phase 6 | ⏳ Planned | AI query patterns |

---

## 🐳 Docker Deployment

```bash
# Full stack
docker-compose -f docker-compose.full.yml up -d

# DB only
docker-compose up -d

# Check status
docker-compose ps
```

---

## 📄 License

Apache 2.0
