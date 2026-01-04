# Phase 1: Foundation

**Goal:** Single-node key-value store with core infrastructure

**Duration:** ~2 weeks

---

## Objectives

By the end of this phase, you will have:
- A working single-node StrangeDB with HTTP API
- BadgerDB as the storage engine
- HLC (Hybrid Logical Clock) implementation
- Docker containerization
- Basic test coverage

---

## Task Breakdown

### 1.1 Project Setup
- [ ] Initialize Go module (`github.com/yourusername/strangedb`)
- [ ] Create directory structure as per design doc
- [ ] Setup `.gitignore`, `Makefile`, `LICENSE`
- [ ] Configure linting (golangci-lint)
- [ ] Create initial `go.mod` with dependencies

### 1.2 Configuration Management
- [ ] Create `internal/config/config.go`
- [ ] Environment variable parsing
- [ ] Command-line flag parsing
- [ ] Default values
- [ ] Validation logic

### 1.3 Logging Infrastructure
- [ ] Setup zerolog for structured logging
- [ ] Log levels (debug, info, warn, error)
- [ ] Request ID propagation
- [ ] Pretty printing for development

### 1.4 Hybrid Logical Clock (HLC)
- [ ] Create `internal/hlc/clock.go`
- [ ] Implement `Now()` - generate new timestamp
- [ ] Implement `Update()` - update on receive
- [ ] Implement `Compare()` - compare two HLC timestamps
- [ ] Thread-safe implementation
- [ ] Unit tests

### 1.5 Storage Layer
- [ ] Create `internal/storage/storage.go` - interface
- [ ] Create `internal/storage/badger.go` - BadgerDB impl
- [ ] Key encoding (`d:`, `m:`, `t:` prefixes)
- [ ] Value encoding (protobuf or JSON)
- [ ] Basic operations: Get, Set, Delete
- [ ] Tombstone support
- [ ] Unit tests

### 1.6 HTTP API Server
- [ ] Create `internal/transport/http/server.go`
- [ ] Create `internal/transport/http/handlers.go`
- [ ] Implement endpoints:
  - `POST /api/v1/kv` - Set key
  - `GET /api/v1/kv/{key}` - Get key
  - `DELETE /api/v1/kv/{key}` - Delete key
  - `GET /health` - Health check
  - `GET /api/v1/status` - Node status
- [ ] Request/response logging middleware
- [ ] Error handling middleware
- [ ] Unit and integration tests

### 1.7 Node Lifecycle
- [ ] Create `internal/node/node.go`
- [ ] State machine (New → Starting → Ready → Stopping → Stopped)
- [ ] Graceful startup
- [ ] Graceful shutdown

### 1.8 Main Entry Point
- [ ] Create `cmd/strangedb/main.go`
- [ ] Wire all components together
- [ ] Signal handling (SIGINT, SIGTERM)

### 1.9 Docker Support *(Optional)*
- [ ] Create `Dockerfile` (multi-stage build)
- [ ] Create `.dockerignore`
- [ ] Build script in Makefile

### 1.10 Testing & Documentation *(Optional)*
- [ ] Unit tests for all packages
- [ ] Integration test for HTTP API
- [ ] Basic README with quickstart

---

## Key Files to Create

```
strangedb/
├── cmd/strangedb/main.go
├── internal/
│   ├── config/config.go
│   ├── hlc/clock.go
│   ├── storage/
│   │   ├── storage.go
│   │   ├── badger.go
│   │   └── encoding.go
│   ├── transport/http/
│   │   ├── server.go
│   │   └── handlers.go
│   └── node/node.go
├── Dockerfile
├── Makefile
├── go.mod
└── README.md
```

---

## Definition of Done

- [ ] `make build` produces binary
- [ ] `make test` passes with >60% coverage
- [ ] `docker build` creates working image
- [ ] Can SET/GET/DELETE keys via HTTP
- [ ] HLC timestamps attached to all writes
- [ ] Graceful shutdown works
- [ ] Logs are structured JSON
