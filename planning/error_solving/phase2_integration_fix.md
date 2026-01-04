# Error Solving: Phase 1.5 + Phase 2 Test Failures

**Date:** 2024-12-21  
**Symptoms:** Phase 1 test 1.5 (HLC) and all Phase 2 tests failing

---

## Root Cause Analysis

### 🔴 Critical Issue: Phase 2 Components Not Integrated

The Phase 2 components exist as files but are **NOT wired together** in the application:

| Component | File Exists? | Integrated in node.go? | Used by handlers? |
|-----------|--------------|------------------------|-------------------|
| Coordinator | ✅ `internal/coordinator/coordinator.go` | ❌ NO | ❌ NO |
| Hash Ring | ✅ `internal/ring/ring.go` | ❌ NO | ❌ NO |
| Gossip | ✅ `internal/gossip/gossiper.go` | ❌ NO | ❌ NO |
| gRPC Server | ✅ `internal/transport/grpc/server.go` | ❌ NO | N/A |
| gRPC Client | ✅ `internal/transport/grpc/client.go` | ❌ NO | ❌ NO |

**Current `node.go` creates:**
- ✅ BadgerDB storage
- ✅ HLC clock  
- ✅ HTTP handler (direct to storage)
- ✅ HTTP server

**Missing from `node.go`:**
- ❌ Consistent hash ring
- ❌ Gossip protocol
- ❌ gRPC server
- ❌ gRPC client
- ❌ Coordinator

**Current `handlers.go`:**
- Directly uses `storage.Get/Set/Delete`
- Should use `coordinator.Get/Set/Delete` for distributed operations

---

## Solution Overview

### Step 1: Update `node.go` to Initialize All Phase 2 Components

The node must create and wire together ALL components:

```go
// internal/node/node.go - UPDATED VERSION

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
    "github.com/AuraReaper/strangedb/internal/logger"
    "github.com/AuraReaper/strangedb/internal/ring"
    "github.com/AuraReaper/strangedb/internal/storage"
    grpcTransport "github.com/AuraReaper/strangedb/internal/transport/grpc"
    httpTransport "github.com/AuraReaper/strangedb/internal/transport/http"
)

type Node struct {
    cfg         *config.Config
    storage     storage.Storage
    clock       *hlc.Clock
    ring        *ring.ConsistentHashRing
    gossiper    *gossip.Gossiper
    coordinator *coordinator.Coordinator
    grpcServer  *grpcTransport.Server
    grpcClient  *grpcTransport.Client
    httpServer  *httpTransport.Server
}

func New(cfg *config.Config) (*Node, error) {
    // 1. Initialize storage
    store := storage.NewBadgerStorage(cfg.DataDir)

    // 2. Initialize HLC
    clock := hlc.NewClock(cfg.NodeID)

    // 3. Initialize hash ring and add all seed nodes
    hashRing := ring.New(cfg.VNodes)
    
    // Build this node's URL
    nodeURL := fmt.Sprintf("localhost:%d", cfg.GRPCPort)
    
    // Add this node to the ring
    hashRing.AddNode(nodeURL)
    
    // Add seed nodes to the ring
    for _, seed := range cfg.Seeds {
        hashRing.AddNode(seed)
    }

    // 4. Initialize gRPC client (for communicating with other nodes)
    grpcClient := grpcTransport.NewClient()

    // 5. Initialize gossiper
    gossiper := gossip.New(nodeURL, cfg.Seeds, cfg.GossipInterval)
    
    // Set callback to update ring when membership changes
    gossiper.SetMembershipChangeCallback(func(members []string) {
        // Update ring with new membership
        for _, member := range members {
            hashRing.AddNode(member)
        }
    })

    // 6. Initialize coordinator
    log := logger.WithComponent("coordinator")
    coord := coordinator.New(
        nodeURL,
        hashRing,
        store,
        clock,
        grpcClient,
        cfg.ReplicationN,
        cfg.ReadQuorum,
        cfg.WriteQuorum,
        log,
    )

    // 7. Initialize gRPC server (for receiving requests from other nodes)
    grpcServer := grpcTransport.NewServer(cfg.GRPCPort, store, clock)

    // 8. Initialize HTTP handler with COORDINATOR (not direct storage!)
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

    // 2. Start gRPC server
    go func() {
        if err := n.grpcServer.Start(); err != nil {
            fmt.Printf("gRPC server error: %v\n", err)
        }
    }()

    // 3. Start gossiper
    n.gossiper.Start()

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

### Step 2: Update `handlers.go` to Use Coordinator

The HTTP handlers must use the coordinator instead of direct storage:

```go
// internal/transport/http/handlers.go - UPDATED VERSION

package http

import (
    "context"
    "encoding/base64"
    "time"

    "github.com/AuraReaper/strangedb/internal/coordinator"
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

    // CHANGED: Use coordinator instead of direct storage
    ctx := context.Background()
    record, err := h.coordinator.Set(ctx, req.Key, value)
    if err != nil {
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

    // CHANGED: Use coordinator instead of direct storage
    ctx := context.Background()
    record, err := h.coordinator.Get(ctx, key)
    if err == storage.ErrKeyNotFound {
        return fiber.NewError(fiber.StatusNotFound, "key not found")
    }
    if err == storage.ErrKeyDeleted {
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

    // CHANGED: Use coordinator instead of direct storage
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

// Health and Status remain unchanged...
```

---

### Step 3: Fix Seed URL Format

The `run_cluster.sh` uses HTTP URLs like `http://localhost:9000`, but the ring and gRPC need the **gRPC port** addresses:

**Current (Broken):**
```bash
NODE1_URL="http://localhost:9000"  # HTTP port
ALL_SEEDS="${NODE1_URL},..."
```

**Fixed:**
```bash
# Use gRPC ports for seeds (node-to-node communication)
NODE1_GRPC="localhost:9001"
NODE2_GRPC="localhost:9011"
NODE3_GRPC="localhost:9021"
ALL_SEEDS="${NODE1_GRPC},${NODE2_GRPC},${NODE3_GRPC}"
```

---

### Step 4: Update run_cluster.sh

```bash
#!/bin/bash

set -e
mkdir -p logs

echo "Building StrangeDB..."
go build -o build/strangedb ./cmd/strangedb

mkdir -p data/node1 data/node2 data/node3

pkill -f "strangedb" 2>/dev/null || true
sleep 1

# Use gRPC ports for seeds (inter-node communication)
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
echo "  Node 1: http://localhost:9000 (gRPC: 9001)"
echo "  Node 2: http://localhost:9010 (gRPC: 9011)"
echo "  Node 3: http://localhost:9020 (gRPC: 9021)"
```

---

## Summary of Problems & Fixes

| # | Problem | File | Fix |
|---|---------|------|-----|
| 1 | node.go doesn't initialize ring | `internal/node/node.go` | Add ring initialization |
| 2 | node.go doesn't initialize gossip | `internal/node/node.go` | Add gossip initialization |
| 3 | node.go doesn't start gRPC server | `internal/node/node.go` | Add gRPC server start |
| 4 | node.go doesn't create coordinator | `internal/node/node.go` | Add coordinator creation |
| 5 | handlers.go uses direct storage | `internal/transport/http/handlers.go` | Use coordinator instead |
| 6 | Seeds use HTTP ports | `scripts/run_cluster.sh` | Use gRPC ports |

---

## After Applying Fixes

Re-run the tests:

```bash
# Rebuild
make build

# Start cluster
./scripts/run_cluster.sh

# Test Phase 2
curl -X POST http://localhost:9000/api/v1/kv \
  -d '{"key": "test:distributed", "value": "dGVzdA=="}'

# Should work from any node now
curl http://localhost:9010/api/v1/kv/test:distributed
curl http://localhost:9020/api/v1/kv/test:distributed
```

Check logs for quorum info:
```bash
tail -f logs/node1.log
```

---

*Document created: 2024-12-21*
