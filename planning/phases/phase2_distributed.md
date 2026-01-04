# Phase 2: Distributed Core

**Goal:** Multi-node cluster with data distribution

**Duration:** ~3 weeks

**Prerequisites:** Phase 1 complete

---

## Objectives

By the end of this phase, you will have:
- 3-node cluster running locally
- Consistent hashing with virtual nodes
- gRPC inter-node communication
- Gossip protocol for cluster membership
- Automatic request routing

---

## Task Breakdown

### 2.1 Protocol Buffers Setup
- [ ] Create `internal/transport/grpc/proto/node.proto`
- [ ] Define messages: SetRequest, GetRequest, DeleteRequest
- [ ] Define NodeService with RPC methods
- [ ] Generate Go code with protoc
- [ ] Add to Makefile

### 2.2 Consistent Hash Ring
- [ ] Create `internal/ring/ring.go`
- [ ] MD5-based hashing function
- [ ] Virtual node support (150 per physical node)
- [ ] AddNode, RemoveNode operations
- [ ] GetNode(key) - find responsible node
- [ ] GetReplicas(key, n) - get N replica nodes
- [ ] Thread-safe with RWMutex
- [ ] Unit tests with collision testing

### 2.3 gRPC Transport Layer
- [ ] Create `internal/transport/grpc/server.go`
- [ ] Create `internal/transport/grpc/client.go`
- [ ] Implement NodeService server
- [ ] Client connection pooling
- [ ] Timeout configuration
- [ ] Retry logic with backoff
- [ ] Unit tests

### 2.4 Gossip Protocol - Core
- [ ] Create `internal/gossip/gossiper.go`
- [ ] Create `internal/gossip/membership.go`
- [ ] SWIM-based protocol implementation
- [ ] Periodic heartbeats (1 second interval)
- [ ] SYN-ACK-ACK2 message exchange
- [ ] State propagation

### 2.5 Gossip Protocol - Failure Detection
- [ ] Create `internal/gossip/detector.go`
- [ ] Heartbeat tracking per node
- [ ] Suspect state after 3 missed heartbeats
- [ ] Dead state after 10 seconds in suspect
- [ ] Node removal from ring
- [ ] Unit tests

### 2.6 Cluster Membership
- [ ] Seed node configuration
- [ ] Join cluster protocol
- [ ] Leave cluster protocol
- [ ] Cluster view reconciliation
- [ ] API endpoint for cluster status

### 2.7 Request Coordinator
- [ ] Create `internal/coordinator/coordinator.go`
- [ ] Determine primary node for key
- [ ] Forward requests to correct node
- [ ] Handle local vs remote decisions
- [ ] Timeout handling

### 2.8 Replication
- [ ] Write to N replica nodes
- [ ] Parallel writes for performance
- [ ] Wait for W acknowledgments
- [ ] Handle partial failures
- [ ] Return success/failure

### 2.9 Read Operations
- [ ] Read from R replicas
- [ ] Parallel reads
- [ ] Compare responses by HLC
- [ ] Return latest value
- [ ] Handle partial failures

### 2.10 Cluster Scripts
- [ ] Create `scripts/run_cluster.sh`
- [ ] Start 3 nodes locally
- [ ] Different ports for each node
- [ ] Log to separate files
- [ ] Cleanup script

---

## Key Files to Create

```
strangedb/
├── internal/
│   ├── ring/
│   │   ├── ring.go
│   │   └── ring_test.go
│   ├── gossip/
│   │   ├── gossiper.go
│   │   ├── membership.go
│   │   ├── detector.go
│   │   └── messages.go
│   ├── coordinator/
│   │   ├── coordinator.go
│   │   └── replication.go
│   └── transport/grpc/
│       ├── server.go
│       ├── client.go
│       └── proto/
│           └── node.proto
├── scripts/
│   └── run_cluster.sh
└── docker-compose.yml
```

---

## Definition of Done

- [ ] 3-node cluster starts without errors
- [ ] Keys are distributed across nodes
- [ ] GET request to any node returns correct value
- [ ] Node failure is detected within 10 seconds
- [ ] Ring rebalances when node joins/leaves
- [ ] All tests pass with >60% coverage
