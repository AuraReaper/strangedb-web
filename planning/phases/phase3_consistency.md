# Phase 3: Consistency & Reliability

**Goal:** Production-ready consistency guarantees

**Duration:** ~2 weeks

**Prerequisites:** Phase 2 complete

---

## Objectives

By the end of this phase, you will have:
- LWW conflict resolution working
- Read repair mechanism
- Hinted handoff for temporary failures
- Anti-entropy with Merkle trees
- Self-healing cluster

---

## Task Breakdown

### 3.1 Last-Write-Wins Resolution
- [ ] Enhance GET to compare HLC from multiple replicas
- [ ] Return value with highest HLC
- [ ] Handle node ID tiebreaker
- [ ] Unit tests for conflict scenarios

### 3.2 Read Repair
- [ ] Create `internal/coordinator/repair.go`
- [ ] Detect stale replicas during read
- [ ] Background repair of stale values
- [ ] Metrics for repair operations
- [ ] Unit tests

### 3.3 Hinted Handoff
- [ ] Create `internal/coordinator/hints.go`
- [ ] Store hints for unavailable nodes
- [ ] Hint format: target node + key + value + HLC
- [ ] Background hint replay when node recovers
- [ ] Hint expiration (configurable TTL)
- [ ] Unit tests

### 3.4 Merkle Tree Implementation
- [ ] Create `internal/antientropy/merkle.go`
- [ ] Build tree from key ranges
- [ ] Hash computation at each level
- [ ] Tree comparison algorithm
- [ ] Find differing key ranges
- [ ] Unit tests

### 3.5 Anti-Entropy Process
- [ ] Create `internal/antientropy/sync.go`
- [ ] Background sync task (every 10 minutes)
- [ ] Exchange Merkle roots with replicas
- [ ] Drill down on differences
- [ ] Sync only differing keys
- [ ] Metrics for sync operations

### 3.6 Tombstone Management
- [ ] Tombstone creation on delete
- [ ] Tombstone TTL configuration
- [ ] Background tombstone cleanup
- [ ] Gossip tombstone propagation
- [ ] Unit tests

### 3.7 Connection Resilience *(Advanced - Optional)*
- [ ] Circuit breaker pattern
- [ ] Connection pool health checks
- [ ] Automatic reconnection
- [ ] Request timeout configuration
- [ ] Unit tests

### 3.8 Graceful Operations *(Advanced - Optional)*
- [ ] Graceful shutdown with pending write flush
- [ ] Graceful node addition with data sync
- [ ] Graceful node removal with data migration
- [ ] Progress reporting for migrations

### 3.9 Integration Tests *(Advanced - Optional)*
- [ ] Multi-node consistency tests
- [ ] Partition simulation tests
- [ ] Recovery scenario tests
- [ ] Chaos testing basics

---

## Key Files to Create

```
strangedb/
├── internal/
│   ├── coordinator/
│   │   ├── repair.go
│   │   └── hints.go
│   ├── antientropy/
│   │   ├── merkle.go
│   │   ├── merkle_test.go
│   │   ├── sync.go
│   │   └── sync_test.go
│   └── storage/
│       └── tombstone.go
└── tests/
    └── integration/
        ├── consistency_test.go
        └── partition_test.go
```

---

## Definition of Done

- [ ] Conflicting writes resolve to latest by HLC
- [ ] Stale replicas are repaired after reads
- [ ] Hinted handoff works for temporary failures
- [ ] Anti-entropy syncs divergent replicas
- [ ] Tombstones are cleaned up after TTL
- [ ] System recovers from network partitions
- [ ] Integration tests pass
