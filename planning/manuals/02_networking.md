# Phase 2: Distributed Core - Instruction Manual

> 📋 **Task Checklist:** See [phase2_distributed.md](../phases/phase2_distributed.md) for the full breakdown

## 🎯 Phase Overview

In this phase, you'll transform your single-node StrangeDB into a **distributed cluster**.

**What you'll learn:**
- Consistent hashing with virtual nodes
- gRPC for inter-node communication
- Gossip protocol for cluster membership
- Request routing and replication

**End result:** A 3-node cluster where you can connect to any node and data is automatically distributed.

---

## 2.1 Protocol Buffers Setup

### Concept
We use **Protocol Buffers (protobuf)** with gRPC for node-to-node communication. It's:
- Faster than JSON (binary format)
- Type-safe with code generation
- Supports streaming

### Learning Resources
- [gRPC Basics](https://grpc.io/docs/languages/go/basics/)
- [Protocol Buffers](https://protobuf.dev/programming-guides/proto3/)

### Implementation

#### Install protoc
```bash
# macOS
brew install protobuf

# Install Go plugins
go install google.golang.org/protobuf/cmd/protoc-gen-go@latest
go install google.golang.org/grpc/cmd/protoc-gen-go-grpc@latest
```

#### Create `internal/transport/grpc/proto/node.proto`

```protobuf
syntax = "proto3";

package strangedb;
option go_package = "github.com/yourusername/strangedb/internal/transport/grpc/proto";

// Timestamp is a Hybrid Logical Clock timestamp
message Timestamp {
    int64 wall_time = 1;
    uint32 logical = 2;
    string node_id = 3;
}

// Record is a stored key-value pair
message Record {
    string key = 1;
    bytes value = 2;
    Timestamp timestamp = 3;
    bool tombstone = 4;
}

// GetRequest is the request for getting a key
message GetRequest {
    string key = 1;
}

// GetResponse is the response for getting a key
message GetResponse {
    bool found = 1;
    Record record = 2;
}

// SetRequest is the request for setting a key
message SetRequest {
    Record record = 1;
}

// SetResponse is the response for setting a key
message SetResponse {
    bool success = 1;
    Timestamp timestamp = 2;
}

// DeleteRequest is the request for deleting a key
message DeleteRequest {
    string key = 1;
    Timestamp timestamp = 2;
}

// DeleteResponse is the response for deleting a key
message DeleteResponse {
    bool success = 1;
}

// NodeService is the gRPC service for node-to-node communication
service NodeService {
    // Get retrieves a key from this node
    rpc Get(GetRequest) returns (GetResponse);
    
    // Set stores a key on this node
    rpc Set(SetRequest) returns (SetResponse);
    
    // Delete deletes a key from this node
    rpc Delete(DeleteRequest) returns (DeleteResponse);
}
```

#### Generate Go code
Add to Makefile:
```makefile
proto:
	protoc --go_out=. --go_opt=paths=source_relative \
		--go-grpc_out=. --go-grpc_opt=paths=source_relative \
		internal/transport/grpc/proto/node.proto
```

Run:
```bash
make proto
```

---

## 2.2 Consistent Hash Ring

### Concept
**Consistent hashing** solves the problem of distributing keys across nodes:
- Each node is placed on a "ring" using a hash of its ID
- Each key is placed on the ring using its hash
- A key belongs to the first node clockwise from its position

**Virtual nodes** improve distribution:
- Each physical node gets 150 "virtual" positions on the ring
- Prevents hotspots from uneven hashing
- Makes rebalancing smoother when nodes join/leave

### Learning Resources
- [Consistent Hashing Explained](https://www.toptal.com/big-data/consistent-hashing)
- [Amazon Dynamo Paper (Section 4.2)](https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf)

### Visual Example
```
Hash Ring (0 to 2^64):

        0°
        │
   N1-v0●────●N2-v0
       /      \
      /        \
90° ──●N3-v0    ●N1-v1── 270°
      \        /
       \      /
   N2-v1●────●N3-v1
        │
       180°

Key "user:123" → hash → 45° → belongs to N2-v0 → Node 2
```

### Implementation

#### Create `internal/ring/ring.go`

```go
package ring

import (
	"crypto/md5"
	"encoding/binary"
	"fmt"
	"sort"
	"sync"
)

// ConsistentHashRing manages key distribution across nodes
type ConsistentHashRing struct {
	mu           sync.RWMutex
	ring         map[uint64]string   // hash -> nodeURL
	sortedHashes []uint64            // sorted hashes for binary search
	nodes        map[string]bool     // physical nodes
	vnodes       int                 // virtual nodes per physical node
}

// New creates a new consistent hash ring
func New(vnodes int) *ConsistentHashRing {
	return &ConsistentHashRing{
		ring:   make(map[uint64]string),
		nodes:  make(map[string]bool),
		vnodes: vnodes,
	}
}

// AddNode adds a physical node to the ring
func (r *ConsistentHashRing) AddNode(nodeURL string) {
	r.mu.Lock()
	defer r.mu.Unlock()

	if r.nodes[nodeURL] {
		return // Already exists
	}

	r.nodes[nodeURL] = true

	// Add virtual nodes
	for i := 0; i < r.vnodes; i++ {
		virtualKey := fmt.Sprintf("%s:%d", nodeURL, i)
		hash := r.hash(virtualKey)
		r.ring[hash] = nodeURL
		r.sortedHashes = append(r.sortedHashes, hash)
	}

	// Keep sorted for binary search
	sort.Slice(r.sortedHashes, func(i, j int) bool {
		return r.sortedHashes[i] < r.sortedHashes[j]
	})
}

// RemoveNode removes a physical node from the ring
func (r *ConsistentHashRing) RemoveNode(nodeURL string) {
	r.mu.Lock()
	defer r.mu.Unlock()

	if !r.nodes[nodeURL] {
		return // Doesn't exist
	}

	delete(r.nodes, nodeURL)

	// Rebuild ring without this node
	newRing := make(map[uint64]string)
	var newHashes []uint64

	for hash, url := range r.ring {
		if url != nodeURL {
			newRing[hash] = url
			newHashes = append(newHashes, hash)
		}
	}

	r.ring = newRing
	r.sortedHashes = newHashes
	sort.Slice(r.sortedHashes, func(i, j int) bool {
		return r.sortedHashes[i] < r.sortedHashes[j]
	})
}

// GetNode returns the node responsible for a key
func (r *ConsistentHashRing) GetNode(key string) string {
	r.mu.RLock()
	defer r.mu.RUnlock()

	if len(r.ring) == 0 {
		return ""
	}

	hash := r.hash(key)

	// Binary search for first node >= hash
	idx := sort.Search(len(r.sortedHashes), func(i int) bool {
		return r.sortedHashes[i] >= hash
	})

	// Wrap around if needed
	if idx == len(r.sortedHashes) {
		idx = 0
	}

	return r.ring[r.sortedHashes[idx]]
}

// GetNodes returns all physical nodes
func (r *ConsistentHashRing) GetNodes() []string {
	r.mu.RLock()
	defer r.mu.RUnlock()

	nodes := make([]string, 0, len(r.nodes))
	for node := range r.nodes {
		nodes = append(nodes, node)
	}
	return nodes
}

// GetReplicas returns N nodes for a key (for replication)
// Returns the primary node and N-1 next distinct nodes clockwise
func (r *ConsistentHashRing) GetReplicas(key string, n int) []string {
	r.mu.RLock()
	defer r.mu.RUnlock()

	if len(r.nodes) == 0 {
		return nil
	}

	// Limit n to number of physical nodes
	if n > len(r.nodes) {
		n = len(r.nodes)
	}

	hash := r.hash(key)

	// Find starting position
	idx := sort.Search(len(r.sortedHashes), func(i int) bool {
		return r.sortedHashes[i] >= hash
	})
	if idx == len(r.sortedHashes) {
		idx = 0
	}

	// Collect n distinct physical nodes
	replicas := make([]string, 0, n)
	seen := make(map[string]bool)

	for len(replicas) < n {
		nodeURL := r.ring[r.sortedHashes[idx]]
		if !seen[nodeURL] {
			seen[nodeURL] = true
			replicas = append(replicas, nodeURL)
		}

		idx++
		if idx == len(r.sortedHashes) {
			idx = 0
		}
	}

	return replicas
}

// hash computes MD5 hash and returns first 8 bytes as uint64
func (r *ConsistentHashRing) hash(key string) uint64 {
	h := md5.Sum([]byte(key))
	return binary.BigEndian.Uint64(h[:8])
}

// Stats returns ring statistics
func (r *ConsistentHashRing) Stats() map[string]interface{} {
	r.mu.RLock()
	defer r.mu.RUnlock()

	// Count virtual nodes per physical node
	distribution := make(map[string]int)
	for _, nodeURL := range r.ring {
		distribution[nodeURL]++
	}

	return map[string]interface{}{
		"total_nodes":    len(r.nodes),
		"virtual_nodes":  len(r.ring),
		"vnodes_per_node": r.vnodes,
		"distribution":   distribution,
	}
}
```

#### Create `internal/ring/ring_test.go`

```go
package ring

import (
	"fmt"
	"testing"
)

func TestAddNode(t *testing.T) {
	ring := New(150)

	ring.AddNode("http://node1:9000")
	ring.AddNode("http://node2:9000")
	ring.AddNode("http://node3:9000")

	nodes := ring.GetNodes()
	if len(nodes) != 3 {
		t.Errorf("Expected 3 nodes, got %d", len(nodes))
	}

	stats := ring.Stats()
	if stats["virtual_nodes"].(int) != 450 {
		t.Errorf("Expected 450 virtual nodes, got %d", stats["virtual_nodes"])
	}
}

func TestGetNode(t *testing.T) {
	ring := New(150)

	ring.AddNode("http://node1:9000")
	ring.AddNode("http://node2:9000")
	ring.AddNode("http://node3:9000")

	// Same key should always return same node
	node1 := ring.GetNode("user:123")
	node2 := ring.GetNode("user:123")

	if node1 != node2 {
		t.Errorf("Same key returned different nodes: %s vs %s", node1, node2)
	}
}

func TestGetReplicas(t *testing.T) {
	ring := New(150)

	ring.AddNode("http://node1:9000")
	ring.AddNode("http://node2:9000")
	ring.AddNode("http://node3:9000")

	replicas := ring.GetReplicas("user:123", 3)

	if len(replicas) != 3 {
		t.Errorf("Expected 3 replicas, got %d", len(replicas))
	}

	// All replicas should be distinct
	seen := make(map[string]bool)
	for _, r := range replicas {
		if seen[r] {
			t.Errorf("Duplicate replica: %s", r)
		}
		seen[r] = true
	}
}

func TestDistribution(t *testing.T) {
	ring := New(150)

	ring.AddNode("http://node1:9000")
	ring.AddNode("http://node2:9000")
	ring.AddNode("http://node3:9000")

	// Generate many keys and count distribution
	counts := make(map[string]int)
	for i := 0; i < 10000; i++ {
		key := fmt.Sprintf("key:%d", i)
		node := ring.GetNode(key)
		counts[node]++
	}

	// Each node should have roughly 1/3 of keys
	for node, count := range counts {
		ratio := float64(count) / 10000.0
		// Allow 10% deviation
		if ratio < 0.25 || ratio > 0.42 {
			t.Errorf("Node %s has uneven distribution: %.2f%%", node, ratio*100)
		}
	}
}

func TestRemoveNode(t *testing.T) {
	ring := New(150)

	ring.AddNode("http://node1:9000")
	ring.AddNode("http://node2:9000")
	ring.AddNode("http://node3:9000")

	// Get node for a key
	keyBefore := ring.GetNode("test-key")

	// Remove that node
	ring.RemoveNode(keyBefore)

	// Key should now map to different node
	keyAfter := ring.GetNode("test-key")

	if keyAfter == keyBefore {
		t.Error("Key should map to different node after removal")
	}

	nodes := ring.GetNodes()
	if len(nodes) != 2 {
		t.Errorf("Expected 2 nodes after removal, got %d", len(nodes))
	}
}
```

---

## 2.3 gRPC Server and Client

### Concept
Nodes communicate via gRPC for:
- Forwarding requests to the correct node
- Replicating data to replica nodes
- Gossip protocol messages

### Implementation

Add dependencies:
```bash
go get google.golang.org/grpc
go get google.golang.org/protobuf
```

#### Create `internal/transport/grpc/server.go`

```go
package grpc

import (
	"context"
	"fmt"
	"net"

	"google.golang.org/grpc"
	pb "github.com/yourusername/strangedb/internal/transport/grpc/proto"
	"github.com/yourusername/strangedb/internal/storage"
	"github.com/yourusername/strangedb/internal/hlc"
)

type Server struct {
	pb.UnimplementedNodeServiceServer
	storage storage.Storage
	clock   *hlc.Clock
	server  *grpc.Server
	port    int
}

func NewServer(storage storage.Storage, clock *hlc.Clock, port int) *Server {
	return &Server{
		storage: storage,
		clock:   clock,
		port:    port,
	}
}

func (s *Server) Start() error {
	listener, err := net.Listen("tcp", fmt.Sprintf(":%d", s.port))
	if err != nil {
		return err
	}

	s.server = grpc.NewServer()
	pb.RegisterNodeServiceServer(s.server, s)

	return s.server.Serve(listener)
}

func (s *Server) Stop() {
	if s.server != nil {
		s.server.GracefulStop()
	}
}

func (s *Server) Get(ctx context.Context, req *pb.GetRequest) (*pb.GetResponse, error) {
	record, err := s.storage.Get(req.Key)
	if err == storage.ErrKeyNotFound || err == storage.ErrKeyDeleted {
		return &pb.GetResponse{Found: false}, nil
	}
	if err != nil {
		return nil, err
	}

	return &pb.GetResponse{
		Found: true,
		Record: &pb.Record{
			Key:   record.Key,
			Value: record.Value,
			Timestamp: &pb.Timestamp{
				WallTime: record.Timestamp.WallTime,
				Logical:  record.Timestamp.Logical,
				NodeId:   record.Timestamp.NodeID,
			},
			Tombstone: record.Tombstone,
		},
	}, nil
}

func (s *Server) Set(ctx context.Context, req *pb.SetRequest) (*pb.SetResponse, error) {
	record := &storage.Record{
		Key:   req.Record.Key,
		Value: req.Record.Value,
		Timestamp: hlc.Timestamp{
			WallTime: req.Record.Timestamp.WallTime,
			Logical:  req.Record.Timestamp.Logical,
			NodeID:   req.Record.Timestamp.NodeId,
		},
		Tombstone: req.Record.Tombstone,
	}

	if err := s.storage.Set(record); err != nil {
		return nil, err
	}

	return &pb.SetResponse{
		Success: true,
		Timestamp: req.Record.Timestamp,
	}, nil
}

func (s *Server) Delete(ctx context.Context, req *pb.DeleteRequest) (*pb.DeleteResponse, error) {
	timestamp := hlc.Timestamp{
		WallTime: req.Timestamp.WallTime,
		Logical:  req.Timestamp.Logical,
		NodeID:   req.Timestamp.NodeId,
	}

	if err := s.storage.Delete(req.Key, timestamp); err != nil {
		return nil, err
	}

	return &pb.DeleteResponse{Success: true}, nil
}
```

#### Create `internal/transport/grpc/client.go`

```go
package grpc

import (
	"context"
	"sync"
	"time"

	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
	pb "github.com/yourusername/strangedb/internal/transport/grpc/proto"
)

type Client struct {
	mu    sync.RWMutex
	conns map[string]*grpc.ClientConn
}

func NewClient() *Client {
	return &Client{
		conns: make(map[string]*grpc.ClientConn),
	}
}

func (c *Client) getConn(address string) (*grpc.ClientConn, error) {
	c.mu.RLock()
	conn, ok := c.conns[address]
	c.mu.RUnlock()

	if ok {
		return conn, nil
	}

	c.mu.Lock()
	defer c.mu.Unlock()

	// Double check
	if conn, ok := c.conns[address]; ok {
		return conn, nil
	}

	// Create new connection
	conn, err := grpc.Dial(address,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
		grpc.WithDefaultCallOptions(grpc.MaxCallRecvMsgSize(16*1024*1024)),
	)
	if err != nil {
		return nil, err
	}

	c.conns[address] = conn
	return conn, nil
}

func (c *Client) Get(ctx context.Context, address string, key string) (*pb.GetResponse, error) {
	conn, err := c.getConn(address)
	if err != nil {
		return nil, err
	}

	client := pb.NewNodeServiceClient(conn)

	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()

	return client.Get(ctx, &pb.GetRequest{Key: key})
}

func (c *Client) Set(ctx context.Context, address string, record *pb.Record) (*pb.SetResponse, error) {
	conn, err := c.getConn(address)
	if err != nil {
		return nil, err
	}

	client := pb.NewNodeServiceClient(conn)

	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()

	return client.Set(ctx, &pb.SetRequest{Record: record})
}

func (c *Client) Delete(ctx context.Context, address string, key string, timestamp *pb.Timestamp) (*pb.DeleteResponse, error) {
	conn, err := c.getConn(address)
	if err != nil {
		return nil, err
	}

	client := pb.NewNodeServiceClient(conn)

	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()

	return client.Delete(ctx, &pb.DeleteRequest{
		Key:       key,
		Timestamp: timestamp,
	})
}

func (c *Client) Close() {
	c.mu.Lock()
	defer c.mu.Unlock()

	for _, conn := range c.conns {
		conn.Close()
	}
	c.conns = make(map[string]*grpc.ClientConn)
}
```

---

## 2.4 Gossip Protocol

### Concept
**Gossip** (or epidemic protocol) spreads information through the cluster:
- Each node periodically contacts random peers
- Exchanges cluster membership state
- Detects failed nodes via heartbeat timeouts

**SWIM-based approach:**
- SYN: Send my view of cluster state
- ACK: Respond with differences
- ACK2: Confirm updates

### Learning Resources
- [SWIM Paper](https://www.cs.cornell.edu/projects/Quicksilver/public_pdfs/SWIM.pdf)
- [Gossip Protocols Explained](https://managementfromscratch.wordpress.com/2016/04/01/gossip-and-failure-detection/)

### Implementation

#### Create `internal/gossip/membership.go`

```go
package gossip

import (
	"sync"
	"time"
)

// NodeState represents the state of a node
type NodeState int

const (
	Alive NodeState = iota
	Suspect
	Dead
)

// Member represents a cluster member
type Member struct {
	NodeURL     string
	State       NodeState
	Heartbeat   int64
	LastUpdated time.Time
}

// Membership manages cluster membership state
type Membership struct {
	mu      sync.RWMutex
	members map[string]*Member
	nodeURL string
}

func NewMembership(nodeURL string) *Membership {
	m := &Membership{
		members: make(map[string]*Member),
		nodeURL: nodeURL,
	}

	// Add self
	m.members[nodeURL] = &Member{
		NodeURL:     nodeURL,
		State:       Alive,
		Heartbeat:   0,
		LastUpdated: time.Now(),
	}

	return m
}

// GetMembers returns all alive members
func (m *Membership) GetMembers() []string {
	m.mu.RLock()
	defer m.mu.RUnlock()

	var members []string
	for url, member := range m.members {
		if member.State == Alive {
			members = append(members, url)
		}
	}
	return members
}

// GetAllMembers returns all members including suspect/dead
func (m *Membership) GetAllMembers() map[string]*Member {
	m.mu.RLock()
	defer m.mu.RUnlock()

	result := make(map[string]*Member)
	for k, v := range m.members {
		result[k] = v
	}
	return result
}

// UpdateMember updates or adds a member
func (m *Membership) UpdateMember(nodeURL string, heartbeat int64) {
	m.mu.Lock()
	defer m.mu.Unlock()

	if member, ok := m.members[nodeURL]; ok {
		if heartbeat > member.Heartbeat {
			member.Heartbeat = heartbeat
			member.State = Alive
			member.LastUpdated = time.Now()
		}
	} else {
		m.members[nodeURL] = &Member{
			NodeURL:     nodeURL,
			State:       Alive,
			Heartbeat:   heartbeat,
			LastUpdated: time.Now(),
		}
	}
}

// MarkSuspect marks a node as suspect
func (m *Membership) MarkSuspect(nodeURL string) {
	m.mu.Lock()
	defer m.mu.Unlock()

	if member, ok := m.members[nodeURL]; ok {
		member.State = Suspect
		member.LastUpdated = time.Now()
	}
}

// MarkDead marks a node as dead
func (m *Membership) MarkDead(nodeURL string) {
	m.mu.Lock()
	defer m.mu.Unlock()

	if member, ok := m.members[nodeURL]; ok {
		member.State = Dead
		member.LastUpdated = time.Now()
	}
}

// IncrementHeartbeat increments own heartbeat
func (m *Membership) IncrementHeartbeat() int64 {
	m.mu.Lock()
	defer m.mu.Unlock()

	if self, ok := m.members[m.nodeURL]; ok {
		self.Heartbeat++
		self.LastUpdated = time.Now()
		return self.Heartbeat
	}
	return 0
}

// GetDigest returns a digest of current membership for gossip
func (m *Membership) GetDigest() map[string]int64 {
	m.mu.RLock()
	defer m.mu.RUnlock()

	digest := make(map[string]int64)
	for url, member := range m.members {
		digest[url] = member.Heartbeat
	}
	return digest
}
```

#### Create `internal/gossip/gossiper.go`

```go
package gossip

import (
	"context"
	"math/rand"
	"sync"
	"time"
)

// Gossiper implements the gossip protocol
type Gossiper struct {
	mu         sync.RWMutex
	membership *Membership
	nodeURL    string
	peers      []string
	interval   time.Duration
	timeout    time.Duration
	stopCh     chan struct{}

	// Callbacks
	onMembershipChange func([]string)
}

// New creates a new Gossiper
func New(nodeURL string, seeds []string, interval time.Duration) *Gossiper {
	g := &Gossiper{
		membership: NewMembership(nodeURL),
		nodeURL:    nodeURL,
		peers:      seeds,
		interval:   interval,
		timeout:    5 * time.Second,
		stopCh:     make(chan struct{}),
	}

	// Add seeds to membership
	for _, seed := range seeds {
		if seed != nodeURL {
			g.membership.UpdateMember(seed, 0)
		}
	}

	return g
}

// SetMembershipChangeCallback sets callback for membership changes
func (g *Gossiper) SetMembershipChangeCallback(fn func([]string)) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.onMembershipChange = fn
}

// Start starts the gossip protocol
func (g *Gossiper) Start() {
	go g.gossipLoop()
	go g.failureDetectionLoop()
}

// Stop stops the gossiper
func (g *Gossiper) Stop() {
	close(g.stopCh)
}

// GetMembers returns alive members
func (g *Gossiper) GetMembers() []string {
	return g.membership.GetMembers()
}

func (g *Gossiper) gossipLoop() {
	ticker := time.NewTicker(g.interval)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			g.gossipRound()
		case <-g.stopCh:
			return
		}
	}
}

func (g *Gossiper) gossipRound() {
	// Increment own heartbeat
	g.membership.IncrementHeartbeat()

	// Pick a random peer
	peers := g.membership.GetMembers()
	if len(peers) <= 1 {
		return
	}

	// Filter out self
	var candidates []string
	for _, peer := range peers {
		if peer != g.nodeURL {
			candidates = append(candidates, peer)
		}
	}

	if len(candidates) == 0 {
		return
	}

	target := candidates[rand.Intn(len(candidates))]
	g.gossipWith(target)
}

func (g *Gossiper) gossipWith(targetURL string) {
	// In real implementation, this would:
	// 1. Send SYN with our digest
	// 2. Receive ACK with their digest + deltas
	// 3. Send ACK2 with our deltas
	//
	// For now, simplified version: just mark as alive
	g.membership.UpdateMember(targetURL, time.Now().Unix())
}

func (g *Gossiper) failureDetectionLoop() {
	ticker := time.NewTicker(g.interval * 5)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			g.checkFailures()
		case <-g.stopCh:
			return
		}
	}
}

func (g *Gossiper) checkFailures() {
	now := time.Now()
	suspectThreshold := g.interval * 5
	deadThreshold := g.interval * 10

	allMembers := g.membership.GetAllMembers()
	membershipChanged := false

	for url, member := range allMembers {
		if url == g.nodeURL {
			continue
		}

		age := now.Sub(member.LastUpdated)

		switch member.State {
		case Alive:
			if age > suspectThreshold {
				g.membership.MarkSuspect(url)
				membershipChanged = true
			}
		case Suspect:
			if age > deadThreshold {
				g.membership.MarkDead(url)
				membershipChanged = true
			}
		}
	}

	if membershipChanged {
		g.mu.RLock()
		callback := g.onMembershipChange
		g.mu.RUnlock()

		if callback != nil {
			callback(g.membership.GetMembers())
		}
	}
}

// HandleGossip handles incoming gossip from another node
func (g *Gossiper) HandleGossip(digest map[string]int64) map[string]int64 {
	// Update membership based on received digest
	for url, heartbeat := range digest {
		g.membership.UpdateMember(url, heartbeat)
	}

	// Return our digest
	return g.membership.GetDigest()
}
```

---

## 2.5 Request Coordinator

### Concept
The **coordinator** is the component that:
1. Receives a client request
2. Determines which nodes should handle it (using hash ring)
3. Sends the request to those nodes
4. Waits for quorum responses
5. Returns the result to the client

### Implementation

#### Create `internal/coordinator/coordinator.go`

```go
package coordinator

import (
	"context"
	"errors"
	"sync"

	"github.com/yourusername/strangedb/internal/hlc"
	"github.com/yourusername/strangedb/internal/ring"
	"github.com/yourusername/strangedb/internal/storage"
	grpcTransport "github.com/yourusername/strangedb/internal/transport/grpc"
	pb "github.com/yourusername/strangedb/internal/transport/grpc/proto"
)

var (
	ErrQuorumNotReached = errors.New("quorum not reached")
	ErrNoNodesAvailable = errors.New("no nodes available")
)

// Coordinator handles request routing and replication
type Coordinator struct {
	nodeURL      string
	ring         *ring.ConsistentHashRing
	storage      storage.Storage
	clock        *hlc.Clock
	grpcClient   *grpcTransport.Client
	replicationN int
	readQuorum   int
	writeQuorum  int
}

// New creates a new coordinator
func New(
	nodeURL string,
	ring *ring.ConsistentHashRing,
	storage storage.Storage,
	clock *hlc.Clock,
	grpcClient *grpcTransport.Client,
	replicationN, readQuorum, writeQuorum int,
) *Coordinator {
	return &Coordinator{
		nodeURL:      nodeURL,
		ring:         ring,
		storage:      storage,
		clock:        clock,
		grpcClient:   grpcClient,
		replicationN: replicationN,
		readQuorum:   readQuorum,
		writeQuorum:  writeQuorum,
	}
}

// Get handles a GET request with quorum reads
func (c *Coordinator) Get(ctx context.Context, key string) (*storage.Record, error) {
	replicas := c.ring.GetReplicas(key, c.replicationN)
	if len(replicas) == 0 {
		return nil, ErrNoNodesAvailable
	}

	// Collect responses from replicas
	type result struct {
		record *storage.Record
		err    error
	}

	resultCh := make(chan result, len(replicas))
	var wg sync.WaitGroup

	for _, replica := range replicas {
		wg.Add(1)
		go func(addr string) {
			defer wg.Done()

			var r *storage.Record
			var err error

			if addr == c.nodeURL {
				// Local read
				r, err = c.storage.Get(key)
			} else {
				// Remote read via gRPC
				resp, e := c.grpcClient.Get(ctx, addr, key)
				if e != nil {
					err = e
				} else if resp.Found {
					r = &storage.Record{
						Key:   resp.Record.Key,
						Value: resp.Record.Value,
						Timestamp: hlc.Timestamp{
							WallTime: resp.Record.Timestamp.WallTime,
							Logical:  resp.Record.Timestamp.Logical,
							NodeID:   resp.Record.Timestamp.NodeId,
						},
						Tombstone: resp.Record.Tombstone,
					}
				} else {
					err = storage.ErrKeyNotFound
				}
			}

			resultCh <- result{record: r, err: err}
		}(replica)
	}

	// Wait for all in background and close channel
	go func() {
		wg.Wait()
		close(resultCh)
	}()

	// Collect quorum responses
	var records []*storage.Record
	var successCount int

	for res := range resultCh {
		if res.err == nil {
			records = append(records, res.record)
			successCount++
		}

		// Check if we have quorum
		if successCount >= c.readQuorum {
			// Find latest by timestamp
			return c.findLatest(records), nil
		}
	}

	if successCount > 0 {
		return c.findLatest(records), nil
	}

	return nil, ErrQuorumNotReached
}

// Set handles a SET request with quorum writes
func (c *Coordinator) Set(ctx context.Context, key string, value []byte) (*storage.Record, error) {
	replicas := c.ring.GetReplicas(key, c.replicationN)
	if len(replicas) == 0 {
		return nil, ErrNoNodesAvailable
	}

	// Create record with timestamp
	timestamp := c.clock.Now()
	record := &storage.Record{
		Key:       key,
		Value:     value,
		Timestamp: timestamp,
		Tombstone: false,
	}

	// Write to replicas
	successCh := make(chan bool, len(replicas))
	var wg sync.WaitGroup

	for _, replica := range replicas {
		wg.Add(1)
		go func(addr string) {
			defer wg.Done()

			var err error
			if addr == c.nodeURL {
				// Local write
				err = c.storage.Set(record)
			} else {
				// Remote write via gRPC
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

			successCh <- (err == nil)
		}(replica)
	}

	go func() {
		wg.Wait()
		close(successCh)
	}()

	// Count successes
	successCount := 0
	for success := range successCh {
		if success {
			successCount++
		}
		if successCount >= c.writeQuorum {
			return record, nil
		}
	}

	if successCount > 0 {
		// Partial success - some writes went through
		return record, nil
	}

	return nil, ErrQuorumNotReached
}

// Delete handles a DELETE request
func (c *Coordinator) Delete(ctx context.Context, key string) error {
	replicas := c.ring.GetReplicas(key, c.replicationN)
	if len(replicas) == 0 {
		return ErrNoNodesAvailable
	}

	timestamp := c.clock.Now()

	successCh := make(chan bool, len(replicas))
	var wg sync.WaitGroup

	for _, replica := range replicas {
		wg.Add(1)
		go func(addr string) {
			defer wg.Done()

			var err error
			if addr == c.nodeURL {
				err = c.storage.Delete(key, timestamp)
			} else {
				_, err = c.grpcClient.Delete(ctx, addr, key, &pb.Timestamp{
					WallTime: timestamp.WallTime,
					Logical:  timestamp.Logical,
					NodeId:   timestamp.NodeID,
				})
			}

			successCh <- (err == nil)
		}(replica)
	}

	go func() {
		wg.Wait()
		close(successCh)
	}()

	successCount := 0
	for success := range successCh {
		if success {
			successCount++
		}
		if successCount >= c.writeQuorum {
			return nil
		}
	}

	if successCount > 0 {
		return nil
	}

	return ErrQuorumNotReached
}

// findLatest finds the record with the latest timestamp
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

## 2.7 Wiring It All Together - Update node.go

> [!IMPORTANT]
> This is the most critical step! Without this, all the components you created won't work together.

The Phase 1 `node.go` only creates storage and HTTP server. We need to update it to initialize ALL distributed components and wire them together.

### Update `internal/node/node.go`

```go
package node

import (
    "context"
    "fmt"
    "os"
    "os/signal"
    "syscall"

    "github.com/AuraReaper/strangedb/internal/config"
    "github.com/AuraReaper/strangedb/internal/coordinator"
    "github.com/AuraReaper/strangedb/internal/gossip"
    "github.com/AuraReaper/strangedb/internal/hlc"
    "github.com/AuraReaper/strangedb/internal/ring"
    "github.com/AuraReaper/strangedb/internal/storage"
    grpcTransport "github.com/AuraReaper/strangedb/internal/transport/grpc"
    httpTransport "github.com/AuraReaper/strangedb/internal/transport/http"
    "github.com/rs/zerolog"
    "github.com/rs/zerolog/log"
)

type Node struct {
    cfg         *config.Config
    storage     storage.Storage
    clock       *hlc.Clock
    ring        *ring.ConsistentHashRing     // NEW
    gossiper    *gossip.Gossiper              // NEW
    coordinator *coordinator.Coordinator      // NEW
    grpcServer  *grpcTransport.Server         // NEW
    grpcClient  *grpcTransport.Client         // NEW
    httpServer  *httpTransport.Server
}

func New(cfg *config.Config) (*Node, error) {
    // 1. Initialize storage (same as Phase 1)
    store := storage.NewBadgerStorage(cfg.DataDir)

    // 2. Initialize HLC (same as Phase 1)
    clock := hlc.NewClock(cfg.NodeID)

    // 3. NEW: Initialize hash ring
    hashRing := ring.New(cfg.VNodes)
    
    // Build this node's gRPC URL (for inter-node communication)
    nodeURL := fmt.Sprintf("localhost:%d", cfg.GRPCPort)
    
    // Add this node to the ring
    hashRing.AddNode(nodeURL)
    
    // Add seed nodes to the ring
    for _, seed := range cfg.Seeds {
        if seed != "" && seed != nodeURL {
            hashRing.AddNode(seed)
        }
    }

    // 4. NEW: Initialize gRPC client (for communicating with other nodes)
    grpcClient := grpcTransport.NewClient()

    // 5. NEW: Initialize gossiper
    gossiper := gossip.New(nodeURL, cfg.Seeds, cfg.GossipInterval)
    
    // Set callback to update ring when membership changes
    gossiper.SetMembershipChangeCallback(func(members []string) {
        for _, member := range members {
            hashRing.AddNode(member)
        }
    })

    // 6. NEW: Initialize coordinator (routes requests, handles quorum)
    coordLogger := log.With().Str("component", "coordinator").Logger()
    coord := coordinator.New(
        nodeURL,
        hashRing,
        store,
        clock,
        grpcClient,
        cfg.ReplicationN,
        cfg.ReadQuorum,
        cfg.WriteQuorum,
        coordLogger,
    )

    // 7. NEW: Initialize gRPC server (receives requests from other nodes)
    grpcServer := grpcTransport.NewServer(cfg.GRPCPort, store, clock)

    // 8. CHANGED: HTTP handler now uses COORDINATOR, not direct storage
    handler := httpTransport.NewHandler(coord, clock, cfg.NodeID)
    httpServer := httpTransport.NewServer(handler, cfg.HTTPPort)

    return &Node{
        cfg:         cfg,
        storage:     store,
        clock:       clock,
        ring:        hashRing,
        gossiper:    gossiper,
        coordinator: coord,
        grpcServer:  grpcServer,
        grpcClient:  grpcClient,
        httpServer:  httpServer,
    }, nil
}

func (n *Node) Start(ctx context.Context) error {
    // 1. Open storage
    if err := n.storage.Open(); err != nil {
        return fmt.Errorf("failed to open storage: %w", err)
    }

    // 2. NEW: Start gRPC server (in background)
    go func() {
        fmt.Printf("Starting gRPC server on port %d\n", n.cfg.GRPCPort)
        if err := n.grpcServer.Start(); err != nil {
            fmt.Printf("gRPC server error: %v\n", err)
        }
    }()

    // 3. NEW: Start gossiper
    n.gossiper.Start()
    fmt.Println("Gossiper started")

    // 4. Start HTTP server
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

func (n *Node) Shutdown() error {
    // Stop in reverse order
    n.gossiper.Stop()
    n.grpcServer.Stop()
    n.grpcClient.Close()
    
    if err := n.httpServer.Shutdown(); err != nil {
        return err
    }
    
    return n.storage.Close()
}

func Run(cfg *config.Config) error {
    node, err := New(cfg)
    if err != nil {
        return err
    }

    ctx, cancel := context.WithCancel(context.Background())
    defer cancel()

    sigCh := make(chan os.Signal, 1)
    signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)

    go func() {
        <-sigCh
        cancel()
    }()

    return node.Start(ctx)
}
```

---

## 2.8 Update handlers.go to Use Coordinator

> [!IMPORTANT]
> The HTTP handlers must use the Coordinator instead of direct storage access. This is what enables distributed operations!

### Update `internal/transport/http/handlers.go`

**Key Changes:**
- Accept `*coordinator.Coordinator` instead of `storage.Storage`
- Call `coordinator.Get/Set/Delete` instead of `storage.Get/Set/Delete`
- Handle `coordinator.ErrQuorumNotReached` error

```go
package http

import (
    "context"
    "encoding/base64"
    "time"

    "github.com/AuraReaper/strangedb/internal/coordinator"  // NEW
    "github.com/AuraReaper/strangedb/internal/hlc"
    "github.com/AuraReaper/strangedb/internal/storage"
    "github.com/gofiber/fiber/v2"
)

type Handler struct {
    coordinator *coordinator.Coordinator  // CHANGED: was storage.Storage
    clock       *hlc.Clock
    nodeID      string
    startTime   time.Time
}

// CHANGED: Accept coordinator instead of storage
func NewHandler(coord *coordinator.Coordinator, clock *hlc.Clock, nodeID string) *Handler {
    return &Handler{
        coordinator: coord,
        clock:       clock,
        nodeID:      nodeID,
        startTime:   time.Now(),
    }
}

type SetKeyRequest struct {
    Key   string `json:"key"`
    Value string `json:"value"`
}

type SetKeyResponse struct {
    Success   bool          `json:"success"`
    Key       string        `json:"key"`
    Timestamp hlc.Timestamp `json:"timestamp"`
}

func (h *Handler) SetKey(c *fiber.Ctx) error {
    var req SetKeyRequest
    if err := c.BodyParser(&req); err != nil {
        return fiber.NewError(fiber.StatusBadRequest, "invalid request body")
    }

    if req.Key == "" {
        return fiber.NewError(fiber.StatusBadRequest, "key is required")
    }

    value, err := base64.StdEncoding.DecodeString(req.Value)
    if err != nil {
        return fiber.NewError(fiber.StatusBadRequest, "value must be base64 encoded")
    }

    // CHANGED: Use coordinator for distributed write
    ctx := context.Background()
    record, err := h.coordinator.Set(ctx, req.Key, value)
    if err != nil {
        if err == coordinator.ErrQuorumNotReached {
            return fiber.NewError(fiber.StatusServiceUnavailable, "quorum not reached")
        }
        return fiber.NewError(fiber.StatusInternalServerError, err.Error())
    }

    return c.JSON(SetKeyResponse{
        Success:   true,
        Key:       req.Key,
        Timestamp: record.Timestamp,
    })
}

type GetKeyResponse struct {
    Key       string        `json:"key"`
    Value     string        `json:"value"`
    Timestamp hlc.Timestamp `json:"timestamp"`
    Node      string        `json:"node"`
}

func (h *Handler) GetKey(c *fiber.Ctx) error {
    key := c.Params("key")
    if key == "" {
        return fiber.NewError(fiber.StatusBadRequest, "key is required")
    }

    // CHANGED: Use coordinator for distributed read
    ctx := context.Background()
    record, err := h.coordinator.Get(ctx, key)
    if err == storage.ErrKeyNotFound || err == storage.ErrKeyDeleted {
        return fiber.NewError(fiber.StatusNotFound, "key not found")
    }
    if err == coordinator.ErrQuorumNotReached {
        return fiber.NewError(fiber.StatusServiceUnavailable, "quorum not reached")
    }
    if err != nil {
        return fiber.NewError(fiber.StatusInternalServerError, err.Error())
    }

    return c.JSON(GetKeyResponse{
        Key:       record.Key,
        Value:     base64.StdEncoding.EncodeToString(record.Value),
        Timestamp: record.Timestamp,
        Node:      h.nodeID,
    })
}

type DeleteKeyResponse struct {
    Success   bool   `json:"success"`
    Key       string `json:"key"`
    Tombstone bool   `json:"tombstone_created"`
}

func (h *Handler) DeleteKey(c *fiber.Ctx) error {
    key := c.Params("key")
    if key == "" {
        return fiber.NewError(fiber.StatusBadRequest, "key is required")
    }

    // CHANGED: Use coordinator for distributed delete
    ctx := context.Background()
    if err := h.coordinator.Delete(ctx, key); err != nil {
        if err == coordinator.ErrQuorumNotReached {
            return fiber.NewError(fiber.StatusServiceUnavailable, "quorum not reached")
        }
        return fiber.NewError(fiber.StatusInternalServerError, err.Error())
    }

    return c.JSON(DeleteKeyResponse{
        Success:   true,
        Key:       key,
        Tombstone: true,
    })
}

// Health and Status handlers remain the same as Phase 1
type HealthResponse struct {
    Status        string `json:"status"`
    Node          string `json:"node"`
    UptimeSeconds int64  `json:"uptime_seconds"`
}

func (h *Handler) Health(c *fiber.Ctx) error {
    return c.JSON(HealthResponse{
        Status:        "healthy",
        Node:          h.nodeID,
        UptimeSeconds: int64(time.Since(h.startTime).Seconds()),
    })
}

type StatusResponse struct {
    NodeID  string `json:"node_id"`
    Status  string `json:"status"`
    Storage string `json:"storage"`
}

func (h *Handler) Status(c *fiber.Ctx) error {
    return c.JSON(StatusResponse{
        NodeID:  h.nodeID,
        Status:  "running",
        Storage: "ok",
    })
}
```

---

## 2.9 Fix the Cluster Startup Script

> [!WARNING]  
> Seeds must use **gRPC ports**, not HTTP ports! Nodes communicate via gRPC.

### Update `scripts/run_cluster.sh`

```bash
#!/bin/bash

set -e
mkdir -p logs

echo "Building StrangeDB..."
go build -o build/strangedb ./cmd/strangedb

mkdir -p data/node1 data/node2 data/node3

pkill -f "strangedb" 2>/dev/null || true
sleep 1

# FIXED: Use gRPC ports for seeds (inter-node communication)
NODE1_GRPC="localhost:9001"
NODE2_GRPC="localhost:9011"
NODE3_GRPC="localhost:9021"
ALL_SEEDS="${NODE1_GRPC},${NODE2_GRPC},${NODE3_GRPC}"

echo "Starting Node 1..."
./build/strangedb \
    --node-id node-1 \
    --http-port 9000 \
    --grpc-port 9001 \
    --data-dir ./data/node1 \
    --seeds "${ALL_SEEDS}" \
    > logs/node1.log 2>&1 &

echo "Starting Node 2..."
./build/strangedb \
    --node-id node-2 \
    --http-port 9010 \
    --grpc-port 9011 \
    --data-dir ./data/node2 \
    --seeds "${ALL_SEEDS}" \
    > logs/node2.log 2>&1 &

echo "Starting Node 3..."
./build/strangedb \
    --node-id node-3 \
    --http-port 9020 \
    --grpc-port 9021 \
    --data-dir ./data/node3 \
    --seeds "${ALL_SEEDS}" \
    > logs/node3.log 2>&1 &

sleep 3

echo ""
echo "Cluster started!"
echo "  Node 1: HTTP=localhost:9000, gRPC=localhost:9001"
echo "  Node 2: HTTP=localhost:9010, gRPC=localhost:9011"
echo "  Node 3: HTTP=localhost:9020, gRPC=localhost:9021"
echo ""
echo "Test with:"
echo "  curl -X POST http://localhost:9000/api/v1/kv -d '{\"key\":\"test\",\"value\":\"aGVsbG8=\"}'"
echo "  curl http://localhost:9010/api/v1/kv/test  # Should work from any node!"
echo ""
echo "Logs: tail -f logs/node1.log"
echo "Stop: pkill -f strangedb"
```

---

## ✅ Phase 2 Checklist

Before moving to Phase 3, verify:

**Component Implementation:**
- [ ] Proto files generated (`make proto`)
- [ ] Hash ring distributes keys evenly (run distribution test)
- [ ] gRPC server/client implemented
- [ ] Gossip protocol implemented
- [ ] Coordinator implemented

**Integration (CRITICAL):**
- [ ] `node.go` updated with ALL Phase 2 components
- [ ] `handlers.go` uses coordinator (not direct storage)
- [ ] Cluster script uses gRPC ports for seeds

**Verification:**
- [ ] Cluster script starts 3 nodes successfully
- [ ] SET on Node 1, GET from Node 2 works
- [ ] Writes replicate to N nodes (check logs)
- [ ] Gossip detects node failures
- [ ] All tests pass

---

## 🎉 Congratulations!

You've built a distributed cluster! You now have:
- Consistent hashing for key distribution
- Node-to-node gRPC communication
- Gossip protocol for cluster membership
- Automatic request routing
- Data replication

**Next:** [Phase 3: Consistency & Reliability](03_consistency.md)
