# Phase 4: Observability & Operations

**Goal:** Production observability and CLI tooling

**Duration:** ~2 weeks

**Prerequisites:** Phase 3 complete

---

## Objectives

By the end of this phase, you will have:
- OpenTelemetry integration
- Prometheus metrics endpoint
- Beautiful `strange-cli` with Bubble Tea
- Structured logging throughout
- Operational runbooks

---

## Task Breakdown

### 4.1 Prometheus Metrics *(Core)*
- [ ] Create `internal/telemetry/metrics.go`
- [ ] Setup Prometheus registry
- [ ] Define core metrics:
  - `strangedb_requests_total` (counter)
  - `strangedb_request_duration_seconds` (histogram)
  - `strangedb_keys_total` (gauge)
  - `strangedb_replication_lag_seconds` (gauge)
  - `strangedb_gossip_messages_total` (counter)
- [ ] Expose `/metrics` endpoint

### 4.2 strange-cli with Bubble Tea *(Core)*
- [ ] Create `cmd/strange-cli/main.go`
- [ ] Setup Bubble Tea framework
- [ ] Create `cli/` directory structure
- [ ] Design ASCII art logo (purple/cyan theme)
- [ ] Implement Cluster View (node status, health indicators)
- [ ] Implement Key Operations (GET/SET/DELETE)
- [ ] Implement Metrics View
- [ ] Tab-based navigation & keyboard shortcuts
- [ ] Add to Makefile

### 4.3 OpenTelemetry Tracing *(Advanced - Optional)*
- [ ] Create `internal/telemetry/tracing.go`
- [ ] Setup OpenTelemetry tracer
- [ ] Trace HTTP requests
- [ ] Trace gRPC calls
- [ ] Trace storage operations
- [ ] Context propagation

### 4.4 Enhanced Logging *(Advanced - Optional)*
- [ ] Request ID in all logs
- [ ] Correlation ID for distributed tracing
- [ ] Log sampling for high-volume operations
- [ ] Log rotation configuration
- [ ] JSON output for log aggregation

### 4.5 Operational Documentation
- [ ] Create `docs/operations.md`
- [ ] Startup procedures
- [ ] Shutdown procedures
- [ ] Scaling procedures
- [ ] Troubleshooting guide
- [ ] Common issues

---

## Key Files to Create

```
strangedb/
├── cmd/strange-cli/
│   └── main.go
├── cli/
│   ├── main.go
│   ├── model.go
│   ├── views/
│   │   ├── cluster.go
│   │   ├── keys.go
│   │   ├── metrics.go
│   │   └── help.go
│   ├── components/
│   │   ├── logo.go
│   │   ├── table.go
│   │   └── spinner.go
│   └── styles/
│       └── styles.go
├── internal/telemetry/
│   ├── metrics.go
│   └── tracing.go
└── docs/
    └── operations.md
```

---

## strange-cli Preview

```
╔═══════════════════════════════════════════════════════════════════╗
║                                                                    ║
║   ███████╗████████╗██████╗  █████╗ ███╗   ██╗ ██████╗ ███████╗    ║
║   ██╔════╝╚══██╔══╝██╔══██╗██╔══██╗████╗  ██║██╔════╝ ██╔════╝    ║
║   ███████╗   ██║   ██████╔╝███████║██╔██╗ ██║██║  ███╗█████╗      ║
║   ╚════██║   ██║   ██╔══██╗██╔══██║██║╚██╗██║██║   ██║██╔══╝      ║
║   ███████║   ██║   ██║  ██║██║  ██║██║ ╚████║╚██████╔╝███████╗    ║
║   ╚══════╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═══╝ ╚═════╝ ╚══════╝    ║
║                                                         DB v0.1.0  ║
╠═══════════════════════════════════════════════════════════════════╣
║  [Cluster]  [Keys]  [Metrics]  [Help]                    [q] Quit  ║
╠═══════════════════════════════════════════════════════════════════╣
║                                                                    ║
║   Cluster Status                                                   ║
║   ──────────────                                                   ║
║   ● node-1  localhost:9001  [LEADER]   Keys: 1,234                 ║
║   ● node-2  localhost:9002  [FOLLOWER] Keys: 1,198                 ║
║   ● node-3  localhost:9003  [FOLLOWER] Keys: 1,245                 ║
║                                                                    ║
║   Ring Distribution: ████████████████████████████████ 100%         ║
║                      node-1: 33% | node-2: 34% | node-3: 33%       ║
║                                                                    ║
╚═══════════════════════════════════════════════════════════════════╝
```

---

## Definition of Done

- [ ] `/metrics` endpoint exposes Prometheus metrics
- [ ] Traces appear in Jaeger/similar
- [ ] `strange-cli` connects to cluster
- [ ] Can view cluster status in CLI
- [ ] Can GET/SET/DELETE via CLI
- [ ] ASCII logo displays on startup
- [ ] Operations docs are complete
