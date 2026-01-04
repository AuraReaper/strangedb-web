# Phase 6: AI Features - Query Pattern Learning

> 📋 **Task Checklist:** See [phase6_ai_advanced.md](../phases/phase6_ai_advanced.md) for the full breakdown

## 🎯 Overview
Add the "Strange" to StrangeDB - AI-powered query insights.

---

## 6.1 Access Pattern Tracking

### Concept
Track how keys are accessed to detect hot keys and predict patterns.

### Implementation (`internal/ai/tracker.go`)

```go
package ai

import (
	"sort"
	"sync"
	"time"
)

type PatternTracker struct {
	mu           sync.RWMutex
	accessCounts map[string]*AccessStats
	decayFactor  float64
}

type AccessStats struct {
	Key         string
	ReadCount   uint64
	WriteCount  uint64
	LastAccess  time.Time
	HourlyReads [24]uint64
}

func NewTracker() *PatternTracker {
	return &PatternTracker{
		accessCounts: make(map[string]*AccessStats),
		decayFactor:  0.9,
	}
}

func (t *PatternTracker) RecordAccess(key string, isWrite bool) {
	t.mu.Lock()
	defer t.mu.Unlock()

	stats, ok := t.accessCounts[key]
	if !ok {
		stats = &AccessStats{Key: key}
		t.accessCounts[key] = stats
	}

	if isWrite {
		stats.WriteCount++
	} else {
		stats.ReadCount++
	}

	hour := time.Now().Hour()
	stats.HourlyReads[hour]++
	stats.LastAccess = time.Now()
}

func (t *PatternTracker) GetHotKeys(limit int) []HotKey {
	t.mu.RLock()
	defer t.mu.RUnlock()

	var keys []HotKey
	for key, stats := range t.accessCounts {
		score := float64(stats.ReadCount + stats.WriteCount)
		keys = append(keys, HotKey{Key: key, Score: score})
	}

	sort.Slice(keys, func(i, j int) bool {
		return keys[i].Score > keys[j].Score
	})

	if len(keys) > limit {
		keys = keys[:limit]
	}
	return keys
}

type HotKey struct {
	Key   string  `json:"key"`
	Score float64 `json:"score"`
}
```

---

## 6.2 Anomaly Detection (Optional)

```go
// internal/ai/anomaly.go
package ai

type AnomalyDetector struct {
	baseline map[string]float64
	stddev   map[string]float64
}

type Anomaly struct {
	Key      string  `json:"key"`
	Type     string  `json:"type"`
	Severity string  `json:"severity"`
	ZScore   float64 `json:"z_score"`
}

func (ad *AnomalyDetector) Detect(key string, currentRate float64) *Anomaly {
	mean := ad.baseline[key]
	std := ad.stddev[key]

	if std == 0 {
		return nil
	}

	zscore := (currentRate - mean) / std

	if zscore > 3.0 {
		return &Anomaly{
			Key:      key,
			Type:     "spike",
			Severity: "high",
			ZScore:   zscore,
		}
	}
	return nil
}
```

---

## 6.3 Wiring It All Together - Integration

> [!IMPORTANT]
> Without this integration, the AI tracker won't record any access patterns!

### Current Code Structure

Your current `Handler` struct in `internal/transport/http/handlers.go`:

```go
type Handler struct {
	coordinator *coordinator.Coordinator
	clock       *hlc.Clock
	nodeID      string
	startTime   time.Time
	gossiper    *gossip.Gossiper
	ring        *ring.ConsistentHashRing
}

func NewHandler(coord *coordinator.Coordinator, clock *hlc.Clock, nodeID string,
	gossiper *gossip.Gossiper, ring *ring.ConsistentHashRing) *Handler {
	// ...
}
```

Your current `node.go` creates handler at line 78:

```go
handler := httpTransport.NewHandler(coord, clock, cfg.NodeID, gossiper, hashring)
```

---

### Step 1: Create the AI Package

```bash
mkdir -p internal/ai
touch internal/ai/tracker.go
```

---

### Step 2: Add Tracker to Handler Struct

Update `internal/transport/http/handlers.go`:

```diff
import (
	// ... existing imports
+	"github.com/AuraReaper/strangedb/internal/ai"
)

type Handler struct {
	coordinator *coordinator.Coordinator
	clock       *hlc.Clock
	nodeID      string
	startTime   time.Time
	gossiper    *gossip.Gossiper
	ring        *ring.ConsistentHashRing
+	tracker     *ai.PatternTracker  // Phase 6
}

func NewHandler(coord *coordinator.Coordinator, clock *hlc.Clock, nodeID string,
-	gossiper *gossip.Gossiper, ring *ring.ConsistentHashRing) *Handler {
+	gossiper *gossip.Gossiper, ring *ring.ConsistentHashRing,
+	tracker *ai.PatternTracker) *Handler {
	return &Handler{
		coordinator: coord,
		clock:       clock,
		nodeID:      nodeID,
		startTime:   time.Now(),
		gossiper:    gossiper,
		ring:        ring,
+		tracker:     tracker,
	}
}
```

---

### Step 3: Record Access in GET/SET Handlers

In `handlers.go`, add to **GetKey**:

```go
func (h *Handler) GetKey(c *fiber.Ctx) error {
	key := c.Params("key")
	if key == "" {
		return fiber.NewError(fiber.StatusBadRequest, "key is required")
	}

	// Phase 6: Record read access
	if h.tracker != nil {
		h.tracker.RecordAccess(key, false)
	}

	// ... rest of existing GET logic
}
```

In `handlers.go`, add to **SetKey** (after parsing request):

```go
func (h *Handler) SetKey(c *fiber.Ctx) error {
	var req SetKeyRequest
	if err := c.BodyParser(&req); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "invalid request body")
	}

	// Phase 6: Record write access
	if h.tracker != nil {
		h.tracker.RecordAccess(req.Key, true)
	}

	// ... rest of existing SET logic
}
```

---

### Step 4: Add Insights Handlers

Add to `handlers.go`:

```go
// GET /api/v1/insights/hot-keys
func (h *Handler) GetHotKeys(c *fiber.Ctx) error {
	if h.tracker == nil {
		return c.JSON(fiber.Map{"hot_keys": []interface{}{}, "error": "tracker not enabled"})
	}
	
	limit := c.QueryInt("limit", 10)
	hotKeys := h.tracker.GetHotKeys(limit)
	return c.JSON(fiber.Map{
		"hot_keys": hotKeys,
		"total":    len(hotKeys),
	})
}
```

---

### Step 5: Add Routes

Update `internal/transport/http/server.go`:

```go
// Insights API (Phase 6)
api.Get("/insights/hot-keys", handler.GetHotKeys)
```

---

### Step 6: Initialize Tracker in node.go

Update `internal/node/node.go`:

```diff
import (
	// ... existing imports
+	"github.com/AuraReaper/strangedb/internal/ai"
)

type Node struct {
	// ... existing fields
+	tracker *ai.PatternTracker
}

func New(cfg *config.Config) (*Node, error) {
	// ... existing initialization

+	// Phase 6: Initialize pattern tracker
+	tracker := ai.NewTracker()

-	handler := httpTransport.NewHandler(coord, clock, cfg.NodeID, gossiper, hashring)
+	handler := httpTransport.NewHandler(coord, clock, cfg.NodeID, gossiper, hashring, tracker)

	return &Node{
		// ... existing fields
+		tracker: tracker,
	}, nil
}
```

---

## 6.4 Response Examples

```bash
# Test hot keys endpoint
curl http://localhost:9000/api/v1/insights/hot-keys?limit=5
```

```json
{
  "hot_keys": [
    {"key": "session:user:123", "score": 150},
    {"key": "cache:homepage", "score": 87}
  ],
  "total": 2
}
```

---

## ⚠️ Common Integration Mistakes

| Mistake | Symptom | Fix |
|---------|---------|-----|
| Missing `ai` import | Compile error in handlers.go | Add import `"github.com/AuraReaper/strangedb/internal/ai"` |
| Forgot tracker param | `NewHandler` signature mismatch | Update all calls to NewHandler |
| Not nil-checking | Nil pointer panic | Always check `if h.tracker != nil` |
| Wrong param order | Runtime panic | Tracker should be last param |

---

## ✅ Phase 6 Checklist

**Create Files:**
- [ ] `internal/ai/tracker.go` with PatternTracker
- [ ] (Optional) `internal/ai/anomaly.go`

**Modify handlers.go:**
- [ ] Import `internal/ai`
- [ ] Add `tracker *ai.PatternTracker` to Handler struct
- [ ] Add tracker param to NewHandler
- [ ] Add `tracker.RecordAccess(key, false)` in GetKey
- [ ] Add `tracker.RecordAccess(key, true)` in SetKey
- [ ] Add GetHotKeys handler

**Modify server.go:**
- [ ] Add `/api/v1/insights/hot-keys` route

**Modify node.go:**
- [ ] Import `internal/ai`
- [ ] Add tracker field to Node struct
- [ ] Create tracker: `tracker := ai.NewTracker()`
- [ ] Pass tracker to NewHandler

**Test:**
- [ ] `go build ./...` compiles
- [ ] Start cluster, make requests
- [ ] Call `/api/v1/insights/hot-keys` - returns data

---

## 🎉 Congratulations!

After Phase 6, you have a complete distributed key-value store with AI insights!

**What you've built:**
- Phase 1: Single-node KV store with HLC
- Phase 2: Distributed cluster with consistent hashing
- Phase 3: Self-healing with read repair & anti-entropy
- Phase 4: Observability with metrics & CLI
- Phase 5: Web dashboard
- Phase 6: AI query pattern learning

**Keep building!** 🚀
