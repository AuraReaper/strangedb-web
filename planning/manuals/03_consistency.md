# Phase 3: Consistency & Reliability - Instruction Manual

> 📋 **Task Checklist:** See [phase3_consistency.md](../phases/phase3_consistency.md) for the full breakdown

## 🎯 Phase Overview

In this phase, you'll make StrangeDB **reliable and self-healing**.

**What you'll learn:**
- Last-Write-Wins conflict resolution
- Read repair mechanism
- Hinted handoff for temporary failures
- Merkle trees for anti-entropy
- Tombstone management

**End result:** A cluster that automatically recovers from failures and maintains consistency.

---

## 3.1 Last-Write-Wins (LWW) Resolution

### Concept
When reading from multiple replicas, we may get different values. **LWW** resolves this by:
1. Comparing HLC timestamps of all responses
2. Returning the value with the highest timestamp
3. The "latest" write wins

### Why This Works
- HLC ensures timestamps are always increasing
- Even concurrent writes get ordered
- Simple and predictable

### Implementation

Already implemented in `coordinator.findLatest()` from Phase 2. The key logic:

```go
func (c *Coordinator) findLatest(records []*storage.Record) *storage.Record {
    if len(records) == 0 {
        return nil
    }

    latest := records[0]
    for _, r := range records[1:] {
        if hlc.IsAfter(r.Timestamp, latest.Timestamp) {
            latest = r
        }
    }
    return latest
}
```

---

## 3.2 Read Repair

### Concept
During quorum reads, if we detect **stale replicas** (replicas with older data), we repair them in the background.

**Flow:**
1. Read from R replicas
2. Find the latest value (LWW)
3. If any replica had an older value, send them the latest

### Implementation

#### Create `internal/coordinator/repair.go`

```go
package coordinator

import (
	"context"
	"sync"

	"github.com/yourusername/strangedb/internal/hlc"
	"github.com/yourusername/strangedb/internal/storage"
	pb "github.com/yourusername/strangedb/internal/transport/grpc/proto"
)

// ReadRepair handles repairing stale replicas
type ReadRepair struct {
	coordinator *Coordinator
}

func NewReadRepair(coordinator *Coordinator) *ReadRepair {
	return &ReadRepair{coordinator: coordinator}
}

// RepairResults holds results from a quorum read
type RepairResults struct {
	Latest    *storage.Record
	Stale     map[string]*storage.Record // address -> stale record
	Addresses map[string]*storage.Record // all responses by address
}

// CheckAndRepair checks for stale replicas and repairs them
func (rr *ReadRepair) CheckAndRepair(ctx context.Context, results *RepairResults) {
	if results.Latest == nil || len(results.Stale) == 0 {
		return
	}

	// Repair in background
	go func() {
		var wg sync.WaitGroup

		for addr := range results.Stale {
			wg.Add(1)
			go func(address string) {
				defer wg.Done()
				rr.repairReplica(context.Background(), address, results.Latest)
			}(addr)
		}

		wg.Wait()
	}()
}

func (rr *ReadRepair) repairReplica(ctx context.Context, address string, record *storage.Record) error {
	if address == rr.coordinator.nodeURL {
		// Local repair
		return rr.coordinator.storage.Set(record)
	}

	// Remote repair via gRPC
	_, err := rr.coordinator.grpcClient.Set(ctx, address, &pb.Record{
		Key:   record.Key,
		Value: record.Value,
		Timestamp: &pb.Timestamp{
			WallTime: record.Timestamp.WallTime,
			Logical:  record.Timestamp.Logical,
			NodeId:   record.Timestamp.NodeID,
		},
		Tombstone: record.Tombstone,
	})

	return err
}

// AnalyzeResponses analyzes quorum read responses for repair
func (rr *ReadRepair) AnalyzeResponses(
	responses map[string]*storage.Record,
	latest *storage.Record,
) *RepairResults {
	results := &RepairResults{
		Latest:    latest,
		Stale:     make(map[string]*storage.Record),
		Addresses: responses,
	}

	if latest == nil {
		return results
	}

	for addr, record := range responses {
		if record == nil {
			// Missing on this replica
			results.Stale[addr] = nil
		} else if hlc.IsBefore(record.Timestamp, latest.Timestamp) {
			// Stale on this replica
			results.Stale[addr] = record
		}
	}

	return results
}
```

#### Update Coordinator Get to use Read Repair

```go
// In coordinator.go, update Get() method:

func (c *Coordinator) Get(ctx context.Context, key string) (*storage.Record, error) {
    // ... existing code to collect responses ...

    // After finding latest, analyze for repair
    repair := NewReadRepair(c)
    results := repair.AnalyzeResponses(responsesByAddr, latest)
    repair.CheckAndRepair(ctx, results)

    return latest, nil
}
```

---

## 3.3 Hinted Handoff

### Concept
When a replica node is temporarily down during a write:
1. Another node stores a **"hint"** with the data
2. When the down node recovers, hints are replayed
3. Ensures writes aren't lost during brief outages

### Implementation

#### Create `internal/coordinator/hints.go`

```go
package coordinator

import (
	"context"
	"encoding/json"
	"sync"
	"time"

	"github.com/yourusername/strangedb/internal/storage"
)

// Hint represents a hinted write for an unavailable node
type Hint struct {
	TargetNode string          `json:"target_node"`
	Record     *storage.Record `json:"record"`
	CreatedAt  time.Time       `json:"created_at"`
	Attempts   int             `json:"attempts"`
}

// HintStore manages hints for unavailable nodes
type HintStore struct {
	mu       sync.RWMutex
	hints    map[string][]*Hint // targetNode -> hints
	maxHints int
	ttl      time.Duration
}

func NewHintStore(maxHints int, ttl time.Duration) *HintStore {
	hs := &HintStore{
		hints:    make(map[string][]*Hint),
		maxHints: maxHints,
		ttl:      ttl,
	}

	// Start cleanup goroutine
	go hs.cleanupLoop()

	return hs
}

// AddHint stores a hint for an unavailable node
func (hs *HintStore) AddHint(targetNode string, record *storage.Record) {
	hs.mu.Lock()
	defer hs.mu.Unlock()

	hint := &Hint{
		TargetNode: targetNode,
		Record:     record,
		CreatedAt:  time.Now(),
		Attempts:   0,
	}

	hints := hs.hints[targetNode]

	// Limit hints per node
	if len(hints) >= hs.maxHints {
		// Remove oldest hint
		hints = hints[1:]
	}

	hs.hints[targetNode] = append(hints, hint)
}

// GetHints returns all hints for a node
func (hs *HintStore) GetHints(targetNode string) []*Hint {
	hs.mu.RLock()
	defer hs.mu.RUnlock()

	hints := hs.hints[targetNode]
	result := make([]*Hint, len(hints))
	copy(result, hints)
	return result
}

// RemoveHint removes a specific hint
func (hs *HintStore) RemoveHint(targetNode string, record *storage.Record) {
	hs.mu.Lock()
	defer hs.mu.Unlock()

	hints := hs.hints[targetNode]
	filtered := make([]*Hint, 0, len(hints))

	for _, h := range hints {
		if h.Record.Key != record.Key {
			filtered = append(filtered, h)
		}
	}

	hs.hints[targetNode] = filtered
}

// ClearHints clears all hints for a node
func (hs *HintStore) ClearHints(targetNode string) {
	hs.mu.Lock()
	defer hs.mu.Unlock()
	delete(hs.hints, targetNode)
}

func (hs *HintStore) cleanupLoop() {
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()

	for range ticker.C {
		hs.cleanupExpired()
	}
}

func (hs *HintStore) cleanupExpired() {
	hs.mu.Lock()
	defer hs.mu.Unlock()

	now := time.Now()

	for node, hints := range hs.hints {
		filtered := make([]*Hint, 0, len(hints))
		for _, h := range hints {
			if now.Sub(h.CreatedAt) < hs.ttl {
				filtered = append(filtered, h)
			}
		}
		hs.hints[node] = filtered
	}
}

// HintedHandoff manages hint replay
type HintedHandoff struct {
	store      *HintStore
	grpcClient interface{} // Your gRPC client
	interval   time.Duration
	stopCh     chan struct{}
}

func (hh *HintedHandoff) Start() {
	go hh.replayLoop()
}

func (hh *HintedHandoff) replayLoop() {
	ticker := time.NewTicker(hh.interval)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			// Get all nodes with hints
			// Try to replay hints
			// Remove successful hints
		case <-hh.stopCh:
			return
		}
	}
}
```

---

## 3.4 Merkle Tree Anti-Entropy

### Concept
**Anti-entropy** synchronizes replicas in the background using Merkle trees:
1. Build a tree of hashes over key ranges
2. Compare root hashes with replicas
3. Drill down to find differing ranges
4. Sync only the differing keys

**Efficiency:** O(log n) comparisons instead of comparing all keys.

### Learning Resources
- [Merkle Trees Explained](https://brilliant.org/wiki/merkle-tree/)
- [Cassandra Anti-Entropy](https://docs.datastax.com/en/cassandra-oss/3.0/cassandra/operations/opsRepairNodesManualRepair.html)

### Implementation

#### Create `internal/antientropy/merkle.go`

```go
package antientropy

import (
	"crypto/sha256"
	"encoding/hex"
	"sort"
)

// MerkleNode represents a node in the Merkle tree
type MerkleNode struct {
	Hash     string
	Left     *MerkleNode
	Right    *MerkleNode
	StartKey string
	EndKey   string
	IsLeaf   bool
	Keys     []string // Only for leaf nodes
}

// MerkleTree builds a Merkle tree over key ranges
type MerkleTree struct {
	root     *MerkleNode
	depth    int
	keyCount int
}

// Build constructs a Merkle tree from sorted keys and their hashes
func Build(keyHashes map[string]string, depth int) *MerkleTree {
	if len(keyHashes) == 0 {
		return &MerkleTree{root: nil, depth: depth}
	}

	// Sort keys
	keys := make([]string, 0, len(keyHashes))
	for k := range keyHashes {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	root := buildNode(keys, keyHashes, depth, 0, "", "\xff")

	return &MerkleTree{
		root:     root,
		depth:    depth,
		keyCount: len(keys),
	}
}

func buildNode(
	keys []string,
	keyHashes map[string]string,
	maxDepth, currentDepth int,
	startKey, endKey string,
) *MerkleNode {
	if len(keys) == 0 {
		return &MerkleNode{
			Hash:     hashEmpty(),
			StartKey: startKey,
			EndKey:   endKey,
			IsLeaf:   true,
		}
	}

	// If at max depth or few keys, create leaf
	if currentDepth >= maxDepth || len(keys) <= 4 {
		return createLeaf(keys, keyHashes, startKey, endKey)
	}

	// Split keys in half
	mid := len(keys) / 2
	midKey := keys[mid]

	leftKeys := keys[:mid]
	rightKeys := keys[mid:]

	left := buildNode(leftKeys, keyHashes, maxDepth, currentDepth+1, startKey, midKey)
	right := buildNode(rightKeys, keyHashes, maxDepth, currentDepth+1, midKey, endKey)

	// Parent hash is hash of children
	combinedHash := hashStrings(left.Hash, right.Hash)

	return &MerkleNode{
		Hash:     combinedHash,
		Left:     left,
		Right:    right,
		StartKey: startKey,
		EndKey:   endKey,
		IsLeaf:   false,
	}
}

func createLeaf(keys []string, keyHashes map[string]string, startKey, endKey string) *MerkleNode {
	var hashes []string
	for _, k := range keys {
		hashes = append(hashes, keyHashes[k])
	}

	return &MerkleNode{
		Hash:     hashStrings(hashes...),
		StartKey: startKey,
		EndKey:   endKey,
		IsLeaf:   true,
		Keys:     keys,
	}
}

// Compare compares two Merkle trees and returns differing key ranges
func Compare(local, remote *MerkleTree) []KeyRange {
	if local.root == nil && remote.root == nil {
		return nil
	}
	if local.root == nil {
		return []KeyRange{{Start: "", End: "\xff"}}
	}
	if remote.root == nil {
		return []KeyRange{{Start: "", End: "\xff"}}
	}

	return compareNodes(local.root, remote.root)
}

func compareNodes(local, remote *MerkleNode) []KeyRange {
	// If hashes match, no difference
	if local.Hash == remote.Hash {
		return nil
	}

	// If either is leaf, return this range
	if local.IsLeaf || remote.IsLeaf {
		return []KeyRange{{Start: local.StartKey, End: local.EndKey}}
	}

	// Recurse into children
	var ranges []KeyRange
	ranges = append(ranges, compareNodes(local.Left, remote.Left)...)
	ranges = append(ranges, compareNodes(local.Right, remote.Right)...)

	return ranges
}

// KeyRange represents a range of keys
type KeyRange struct {
	Start string
	End   string
}

// Helper functions
func hashEmpty() string {
	h := sha256.Sum256([]byte{})
	return hex.EncodeToString(h[:])
}

func hashStrings(strs ...string) string {
	h := sha256.New()
	for _, s := range strs {
		h.Write([]byte(s))
	}
	return hex.EncodeToString(h.Sum(nil))
}

// GetRootHash returns the root hash of the tree
func (mt *MerkleTree) GetRootHash() string {
	if mt.root == nil {
		return hashEmpty()
	}
	return mt.root.Hash
}
```

---

## 3.5 Tombstone Management

### Concept
When we delete a key, we don't immediately remove it. Instead:
1. Create a **tombstone** marker with timestamp
2. Tombstones are replicated like regular writes
3. After TTL, background process removes tombstones

**Why?**
- Ensures deletes propagate to all replicas
- Prevents "resurrection" of deleted keys

### Implementation

Already handled in storage layer. Add cleanup:

#### Create `internal/storage/tombstone.go`

```go
package storage

import (
	"time"

	"github.com/dgraph-io/badger/v4"
)

// TombstoneCollector cleans up expired tombstones
type TombstoneCollector struct {
	db       *badger.DB
	ttl      time.Duration
	interval time.Duration
	stopCh   chan struct{}
}

func NewTombstoneCollector(db *badger.DB, ttl, interval time.Duration) *TombstoneCollector {
	return &TombstoneCollector{
		db:       db,
		ttl:      ttl,
		interval: interval,
		stopCh:   make(chan struct{}),
	}
}

func (tc *TombstoneCollector) Start() {
	go tc.collectLoop()
}

func (tc *TombstoneCollector) Stop() {
	close(tc.stopCh)
}

func (tc *TombstoneCollector) collectLoop() {
	ticker := time.NewTicker(tc.interval)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			tc.collect()
		case <-tc.stopCh:
			return
		}
	}
}

func (tc *TombstoneCollector) collect() {
	now := time.Now()
	threshold := now.Add(-tc.ttl).UnixNano()

	keysToDelete := [][]byte{}

	// Scan for expired tombstones
	tc.db.View(func(txn *badger.Txn) error {
		opts := badger.DefaultIteratorOptions
		opts.PrefetchValues = true
		it := txn.NewIterator(opts)
		defer it.Close()

		prefix := []byte(dataPrefix)

		for it.Seek(prefix); it.ValidForPrefix(prefix); it.Next() {
			item := it.Item()

			err := item.Value(func(val []byte) error {
				var record Record
				if err := json.Unmarshal(val, &record); err != nil {
					return nil // Skip malformed
				}

				if record.Tombstone && record.Timestamp.WallTime < threshold {
					keysToDelete = append(keysToDelete, item.KeyCopy(nil))
				}

				return nil
			})
			if err != nil {
				continue
			}
		}

		return nil
	})

	// Delete expired tombstones
	if len(keysToDelete) > 0 {
		tc.db.Update(func(txn *badger.Txn) error {
			for _, key := range keysToDelete {
				txn.Delete(key)
			}
			return nil
		})
	}
}
```

---

## 3.6 Wiring It All Together - Integration

> [!IMPORTANT]
> **This is the most critical section!** Without proper integration, all Phase 3 components will compile but NOT run. The fixes below are based on actual bugs discovered during implementation.

### Step 1: Update `internal/coordinator/coordinator.go` - Add Fields and Setters

Add Phase 3 component fields to the Coordinator struct:

```go
// Update the Coordinator struct to include Phase 3 components:
type Coordinator struct {
    nodeURL      string
    ring         *ring.ConsistentHashRing
    storage      storage.Storage
    clock        *hlc.Clock
    grpcClient   *grpcTransport.Client
    replicationN int
    readQuorum   int
    writeQuorum  int
    log          zerolog.Logger

    // Phase 3: Consistency components (ADD THESE)
    readRepair *ReadRepair
    hintStore  *HintStore
}
```

Add setter methods after the `New()` constructor:

```go
// SetReadRepair sets the read repair component (Phase 3)
func (c *Coordinator) SetReadRepair(rr *ReadRepair) {
    c.readRepair = rr
}

// SetHintStore sets the hint store for hinted handoff (Phase 3)
func (c *Coordinator) SetHintStore(hs *HintStore) {
    c.hintStore = hs
}
```

### Step 2: Update `internal/coordinator/hints.go` - Fix HintedHandoff Lifecycle

> [!CAUTION]
> The `NewHintedHandoff` constructor **MUST** initialize the `stopCh` channel, otherwise `Stop()` will panic!

Update the constructor and add the `Stop()` method:

```go
func NewHintedHandoff(store *HintStore, client *grpcTransport.Client, interval time.Duration) *HintedHandoff {
    return &HintedHandoff{
        store:      store,
        grpcClient: client,
        interval:   interval,
        stopCh:     make(chan struct{}),  // CRITICAL: Must initialize this!
    }
}

func (hh *HintedHandoff) Start() {
    go hh.replayLoop()
}

// Stop gracefully stops the hinted handoff replay loop
func (hh *HintedHandoff) Stop() {
    close(hh.stopCh)
}
```

### Step 3: Update `internal/coordinator/coordinator.go` - Fix Get() Method

> [!WARNING]
> Common mistake: Creating a new `ReadRepair` in `Get()` instead of using the configured one via `c.readRepair`.

Update the `Get()` method to use the configured read repair:

```go
func (c *Coordinator) Get(ctx context.Context, key string) (*storage.Record, error) {
    replicas := c.ring.GetReplicas(key, c.replicationN)
    if len(replicas) == 0 {
        return nil, ErrNoNodesAvailable
    }

    // ... existing code to send requests to replicas ...

    // Collect responses WITH addresses for repair analysis
    responsesByAddr := make(map[string]*storage.Record)
    var records []*storage.Record
    successCount := 0

    for res := range resultCh {
        if res.err == nil && res.record != nil {
            responsesByAddr[res.node] = res.record
            records = append(records, res.record)
            successCount++
        } else {
            responsesByAddr[res.node] = nil  // Track failed/missing nodes
        }
    }

    if successCount == 0 {
        return nil, ErrQuorumNotReached
    }

    latest := c.findLatest(records)

    // Trigger read repair asynchronously if configured (Phase 3)
    // IMPORTANT: Use c.readRepair, not NewReadRepair(c)!
    if c.readRepair != nil && latest != nil {
        results := c.readRepair.AnalyzeResponses(responsesByAddr, latest)
        go c.readRepair.CheckAndRepair(context.Background(), results)
    }

    // Quorum check
    if successCount >= c.readQuorum {
        log.Info().Msg("get operation successful")
        return latest, nil
    }

    log.Warn().Msg("quorum not reached, returning partial result")
    return latest, nil
}
```

### Step 4: Update `internal/coordinator/coordinator.go` - Fix Set() Method

Add hinted handoff integration to store hints when writes fail:

```go
func (c *Coordinator) Set(ctx context.Context, key string, value []byte) (*storage.Record, error) {
    // ... existing setup code ...

    for _, replica := range replicas {
        wg.Add(1)
        go func(addr string) {
            defer wg.Done()

            var err error
            if addr == c.nodeURL {
                err = c.storage.Set(record)
            } else {
                _, err = c.grpcClient.Set(ctx, addr, &pb.Record{
                    Key:   record.Key,
                    Value: record.Value,
                    Timestamp: &pb.Timestamp{
                        WallTime: record.Timestamp.WallTime,
                        Logical:  record.Timestamp.Logical,
                        NodeId:   record.Timestamp.NodeID,
                    },
                    Tombstone: false,
                })
            }

            // Phase 3: If write failed and hintStore is configured, store hint
            if err != nil && c.hintStore != nil {
                c.hintStore.AddHint(addr, record)
            }

            resultCh <- setResult{err: err, node: addr}
        }(replica)
    }

    // ... rest of method unchanged ...
}
```

### Step 5: Update `internal/storage/badger.go` - Add DB() Method

The tombstone collector needs access to the raw BadgerDB instance:

```go
// Add this method to BadgerStorage
func (s *BadgerStorage) DB() *badger.DB {
    return s.db
}
```

### Step 6: Update `internal/node/node.go` - Complete Integration

Add Phase 3 fields to the Node struct:

```go
type Node struct {
    cfg                *config.Config
    storage            storage.Storage
    clock              *hlc.Clock
    ring               *ring.ConsistentHashRing
    gossiper           *gossip.Gossiper
    coordinator        *coordinator.Coordinator
    grpcServer         *grpc.Server
    grpcClient         *grpc.Client
    httpServer         *httpTransport.Server
    
    // Phase 3 additions:
    readRepair         *coordinator.ReadRepair
    hintStore          *coordinator.HintStore
    hintedHandoff      *coordinator.HintedHandoff
    tombstoneCollector *storage.TombstoneCollector
}
```

Update the `New()` function - order matters!

```go
func New(cfg *config.Config) (*Node, error) {
    // Phase 1 initialization...
    store := storage.NewBadgerStorage(cfg.DataDir)
    clock := hlc.NewClock(cfg.NodeID)

    // Phase 2 initialization...
    hashring := ring.New(cfg.VNodes)
    nodeURL := fmt.Sprintf("localhost:%d", cfg.GRPCPort)
    hashring.AddNode(nodeURL)
    
    for _, seed := range cfg.Seeds {
        if seed != "" && seed != nodeURL {
            hashring.AddNode(seed)
        }
    }
    
    grpcClient := grpcTransport.NewClient()
    gossiper := gossip.New(nodeURL, cfg.Seeds, cfg.GossipInterval)
    
    // ... gossiper callback setup ...
    
    coordLogger := log.With().Str("component", "coordinator").Logger()
    coord := coordinator.New(
        nodeURL, hashring, store, clock, grpcClient,
        cfg.ReplicationN, cfg.ReadQuorum, cfg.WriteQuorum, coordLogger,
    )

    // ========== Phase 3 Initialization ==========
    
    // 1. Create read repair (needs coordinator reference)
    readRepair := coordinator.NewReadRepair(coord)
    
    // 2. Create hint store (configures max hints and TTL)
    hintStore := coordinator.NewHintStore(1000, cfg.TombstoneTTL)
    
    // 3. Create hinted handoff (needs hint store and gRPC client)
    hintedHandoff := coordinator.NewHintedHandoff(hintStore, grpcClient, time.Minute)
    
    // 4. Create tombstone collector (needs raw DB access)
    // IMPORTANT: store must be *BadgerStorage to call .DB()
    tombstoneCollector := storage.NewTombstoneCollector(
        store.DB(), cfg.TombstoneTTL, time.Hour,
    )
    
    // 5. Wire components into coordinator
    coord.SetReadRepair(readRepair)
    coord.SetHintStore(hintStore)  // Optional: only if using hints in Set()

    // ========== End Phase 3 Initialization ==========

    grpcServer := grpcTransport.NewServer(cfg.GRPCPort, store, clock)
    handler := httpTransport.NewHandler(coord, clock, cfg.NodeID, gossiper, hashring)
    httpServer := httpTransport.NewServer(handler, cfg.HTTPPort)

    return &Node{
        cfg:                cfg,
        storage:            store,
        clock:              clock,
        ring:               hashring,
        gossiper:           gossiper,
        coordinator:        coord,
        grpcServer:         grpcServer,
        grpcClient:         grpcClient,
        httpServer:         httpServer,
        readRepair:         readRepair,
        hintStore:          hintStore,
        hintedHandoff:      hintedHandoff,
        tombstoneCollector: tombstoneCollector,
    }, nil
}
```

Update `Start()` method:

```go
func (n *Node) Start(ctx context.Context) error {
    if err := n.storage.Open(); err != nil {
        return fmt.Errorf("failed to open storage: %w", err)
    }

    go func() {
        fmt.Printf("Starting gRPC server on port %d\n", n.cfg.GRPCPort)
        if err := n.grpcServer.Start(); err != nil {
            fmt.Printf("gRPC server error: %v\n", err)
        }
    }()

    n.gossiper.Start()
    fmt.Println("Gossiper started")

    // Phase 3: Start background tasks
    n.hintedHandoff.Start()
    n.tombstoneCollector.Start()

    errCh := make(chan error, 1)
    go func() {
        errCh <- n.httpServer.Start()
    }()

    select {
    case err := <-errCh:
        return err
    case <-ctx.Done():
        return n.Shutdown()
    }
}
```

Update `Shutdown()` method:

```go
func (n *Node) Shutdown() error {
    n.gossiper.Stop()
    n.grpcServer.Stop()
    n.grpcClient.Close()
    
    // Phase 3: Stop background tasks
    n.hintedHandoff.Stop()
    n.tombstoneCollector.Stop()

    if err := n.httpServer.Shutdown(); err != nil {
        return err
    }

    return n.storage.Close()
}
```

---

## ⚠️ Common Integration Mistakes to Avoid

| Mistake | Symptom | Fix |
|---------|---------|-----|
| Missing `stopCh` initialization | Panic on `Stop()` | Initialize in constructor: `stopCh: make(chan struct{})` |
| Using `NewReadRepair(c)` in Get() | Read repair runs but not configured consistently | Use `c.readRepair` field instead |
| Missing `readRepair` field in Coordinator | Compiler error: undefined field | Add field to struct |
| Missing `SetReadRepair` method | Compiler error on `coord.SetReadRepair()` | Add setter method |
| Calling `store.DB()` on interface | Method not on interface | Cast to `*BadgerStorage` or return concrete type |
| Duplicate record appending | Records processed twice | Only append in one location |

---

## ✅ Phase 3 Checklist

Before moving to Phase 4, verify:

**Component Files Created:**
- [ ] `internal/coordinator/repair.go` - Read repair module
- [ ] `internal/coordinator/hints.go` - Hint store + hinted handoff
- [ ] `internal/antientropy/merkle.go` - Merkle tree
- [ ] `internal/storage/tombstone.go` - Tombstone collector

**Coordinator Updates (CRITICAL):**
- [ ] Added `readRepair` field to Coordinator struct
- [ ] Added `hintStore` field to Coordinator struct  
- [ ] Added `SetReadRepair()` setter method
- [ ] Added `SetHintStore()` setter method
- [ ] Updated `Get()` to use `c.readRepair` (not `NewReadRepair(c)`)
- [ ] Updated `Set()` to store hints on write failures

**HintedHandoff Lifecycle (CRITICAL):**
- [ ] Constructor initializes `stopCh: make(chan struct{})`
- [ ] `Stop()` method exists and closes `stopCh`

**Node Integration:**
- [ ] Node struct has all Phase 3 fields
- [ ] `New()` creates all Phase 3 components in correct order
- [ ] `New()` calls `coord.SetReadRepair(readRepair)`
- [ ] `Start()` calls `hintedHandoff.Start()` and `tombstoneCollector.Start()`
- [ ] `Shutdown()` calls `hintedHandoff.Stop()` and `tombstoneCollector.Stop()`

**Build Verification:**
- [ ] `go build ./...` compiles without errors
- [ ] No undefined field/method errors
- [ ] No nil pointer panics at runtime

---

## 🎉 Congratulations!

You've built a reliable distributed system! You now have:
- Conflict resolution with Last-Write-Wins
- Self-healing with read repair
- Fault tolerance with hinted handoff
- Background sync with anti-entropy
- Proper deletion with tombstones

**Next:** [Phase 4: Observability & CLI](04_observability.md)
