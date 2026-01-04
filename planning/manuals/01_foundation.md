# Phase 1: Foundation - Instruction Manual

> 📋 **Task Checklist:** See [phase1_foundation.md](../phases/phase1_foundation.md) for the full breakdown

## 🎯 Phase Overview

In this phase, you'll build a **single-node key-value store** - the foundation of StrangeDB.

**What you'll learn:**
- How key-value stores work internally
- Hybrid Logical Clocks for distributed timestamps
- Building HTTP REST APIs in Go
- Using BadgerDB for persistent storage

**End result:** A working single-node database you can interact with via HTTP.

---

## 1.1 Project Setup

### Concept
Every Go project starts with a proper module and directory structure. We follow the standard Go project layout.

### Step-by-Step

#### 1. Create the project directory
```bash
mkdir strangedb
cd strangedb
```

#### 2. Initialize Go module
```bash
go mod init github.com/yourusername/strangedb
```

#### 3. Create directory structure
```bash
mkdir -p cmd/strangedb
mkdir -p cmd/strange-cli
mkdir -p internal/{config,hlc,storage,transport/http,node}
mkdir -p pkg/client
mkdir -p scripts
mkdir -p deployments/docker
mkdir -p docs
```

#### 4. Create Makefile
```makefile
# Makefile

.PHONY: build test clean run

# Build the server binary
build:
	go build -o build/strangedb ./cmd/strangedb

# Run tests
test:
	go test -v ./...

# Run tests with coverage
test-coverage:
	go test -v -coverprofile=coverage.out ./...
	go tool cover -html=coverage.out -o coverage.html

# Clean build artifacts
clean:
	rm -rf build/
	rm -f coverage.out coverage.html

# Run the server
run: build
	./build/strangedb

# Format code
fmt:
	go fmt ./...

# Lint code
lint:
	golangci-lint run ./...

# Build Docker image
docker:
	docker build -t strangedb:latest -f deployments/docker/Dockerfile .
```

#### 5. Create .gitignore
```gitignore
# Binaries
build/
*.exe
*.exe~
*.dll
*.so
*.dylib

# Test files
*.test
coverage.out
coverage.html

# IDE
.idea/
.vscode/
*.swp

# Data
data/
*.db

# OS
.DS_Store
Thumbs.db

# Env
.env
.env.local
```

### Verification
```bash
# Your directory should look like this:
tree -L 3
```

---

## 1.2 Configuration Management

### Concept
Configuration should come from multiple sources:
1. **Default values** - Sensible defaults
2. **Environment variables** - Override for deployment
3. **Command-line flags** - Override for testing

We use a struct to hold all configuration and parse from all sources.

### Learning Resources
- [12-Factor App Config](https://12factor.net/config)
- [Go flag package](https://pkg.go.dev/flag)

### Implementation

#### Create `internal/config/config.go`

```go
package config

import (
	"flag"
	"os"
	"strconv"
	"time"
)

// Config holds all configuration for StrangeDB
type Config struct {
	// Node identity
	NodeID string

	// Server settings
	HTTPPort int
	GRPCPort int

	// Storage settings
	DataDir string

	// Cluster settings
	Seeds        []string
	ReplicationN int
	ReadQuorum   int
	WriteQuorum  int
	VNodes       int

	// Timing settings
	GossipInterval    time.Duration
	AntiEntropyInterval time.Duration
	TombstoneTTL      time.Duration

	// Logging
	LogLevel string
}

// DefaultConfig returns configuration with sensible defaults
func DefaultConfig() *Config {
	return &Config{
		NodeID:              generateNodeID(),
		HTTPPort:            9000,
		GRPCPort:            9001,
		DataDir:             "./data",
		Seeds:               []string{},
		ReplicationN:        3,
		ReadQuorum:          2,
		WriteQuorum:         2,
		VNodes:              150,
		GossipInterval:      time.Second,
		AntiEntropyInterval: 10 * time.Minute,
		TombstoneTTL:        24 * time.Hour,
		LogLevel:            "info",
	}
}

// Load loads configuration from environment and flags
func Load() *Config {
	cfg := DefaultConfig()

	// Environment variables
	cfg.loadFromEnv()

	// Command-line flags (override environment)
	cfg.loadFromFlags()

	return cfg
}

func (c *Config) loadFromEnv() {
	if v := os.Getenv("STRANGE_NODE_ID"); v != "" {
		c.NodeID = v
	}
	if v := os.Getenv("STRANGE_HTTP_PORT"); v != "" {
		if port, err := strconv.Atoi(v); err == nil {
			c.HTTPPort = port
		}
	}
	if v := os.Getenv("STRANGE_GRPC_PORT"); v != "" {
		if port, err := strconv.Atoi(v); err == nil {
			c.GRPCPort = port
		}
	}
	if v := os.Getenv("STRANGE_DATA_DIR"); v != "" {
		c.DataDir = v
	}
	if v := os.Getenv("STRANGE_LOG_LEVEL"); v != "" {
		c.LogLevel = v
	}
	// Add more as needed...
}

func (c *Config) loadFromFlags() {
	flag.StringVar(&c.NodeID, "node-id", c.NodeID, "Unique node identifier")
	flag.IntVar(&c.HTTPPort, "http-port", c.HTTPPort, "HTTP API port")
	flag.IntVar(&c.GRPCPort, "grpc-port", c.GRPCPort, "gRPC inter-node port")
	flag.StringVar(&c.DataDir, "data-dir", c.DataDir, "Data directory")
	flag.StringVar(&c.LogLevel, "log-level", c.LogLevel, "Log level (debug/info/warn/error)")

	flag.Parse()
}

func generateNodeID() string {
	hostname, _ := os.Hostname()
	return hostname + "-" + strconv.FormatInt(time.Now().UnixNano()%10000, 10)
}
```

### Testing Config

Create `internal/config/config_test.go`:

```go
package config

import (
	"os"
	"testing"
)

func TestDefaultConfig(t *testing.T) {
	cfg := DefaultConfig()

	if cfg.HTTPPort != 9000 {
		t.Errorf("Expected HTTPPort 9000, got %d", cfg.HTTPPort)
	}
	if cfg.ReplicationN != 3 {
		t.Errorf("Expected ReplicationN 3, got %d", cfg.ReplicationN)
	}
}

func TestEnvOverride(t *testing.T) {
	os.Setenv("STRANGE_HTTP_PORT", "8080")
	defer os.Unsetenv("STRANGE_HTTP_PORT")

	cfg := Load()

	if cfg.HTTPPort != 8080 {
		t.Errorf("Expected HTTPPort 8080 from env, got %d", cfg.HTTPPort)
	}
}
```

### Verification
```bash
go test ./internal/config/...
```

---

## 1.3 Logging Setup

### Concept
Good logging is essential for debugging. We use structured logging (JSON) for production and pretty logging for development.

### Implementation

Add dependency:
```bash
go get github.com/rs/zerolog
```

#### Create `internal/logger/logger.go`

```go
package logger

import (
	"os"
	"time"

	"github.com/rs/zerolog"
)

var log zerolog.Logger

// Init initializes the global logger
func Init(level string, pretty bool) {
	// Set log level
	lvl, err := zerolog.ParseLevel(level)
	if err != nil {
		lvl = zerolog.InfoLevel
	}
	zerolog.SetGlobalLevel(lvl)

	// Configure output
	if pretty {
		log = zerolog.New(zerolog.ConsoleWriter{
			Out:        os.Stdout,
			TimeFormat: time.RFC3339,
		}).With().Timestamp().Caller().Logger()
	} else {
		log = zerolog.New(os.Stdout).With().Timestamp().Logger()
	}
}

// Get returns the global logger
func Get() *zerolog.Logger {
	return &log
}

// WithComponent returns a logger with component field
func WithComponent(component string) zerolog.Logger {
	return log.With().Str("component", component).Logger()
}
```

### Usage Example
```go
log := logger.WithComponent("storage")
log.Info().Str("key", "user:123").Msg("Key stored successfully")
log.Error().Err(err).Msg("Failed to store key")
```

---

## 1.4 Hybrid Logical Clock

### Concept

**Why HLC?**
In distributed systems, we need to order events across nodes. Physical clocks can drift and aren't reliable. Pure logical clocks (Lamport) don't capture real time.

**HLC combines both:**
- Physical time (wall clock)
- Logical counter for events at same physical time
- Node ID as tiebreaker

**Properties:**
- Always greater than or equal to physical time
- Always monotonically increasing
- Captures causality between events

### Learning Resources
- [HLC Paper](https://cse.buffalo.edu/tech-reports/2014-04.pdf)
- [Understanding HLC](https://jepsen.io/consistency/models/vector#hlc)

### Implementation

#### Create `internal/hlc/clock.go`

```go
package hlc

import (
	"sync"
	"time"
)

// Timestamp represents a Hybrid Logical Clock timestamp
type Timestamp struct {
	WallTime int64  `json:"wall_time"` // Physical time in nanoseconds
	Logical  uint32 `json:"logical"`   // Logical counter
	NodeID   string `json:"node_id"`   // Node that generated this timestamp
}

// Clock is a Hybrid Logical Clock
type Clock struct {
	mu     sync.Mutex
	nodeID string
	last   Timestamp
}

// NewClock creates a new HLC for the given node
func NewClock(nodeID string) *Clock {
	return &Clock{
		nodeID: nodeID,
		last: Timestamp{
			WallTime: 0,
			Logical:  0,
			NodeID:   nodeID,
		},
	}
}

// Now generates a new timestamp for a local event
func (c *Clock) Now() Timestamp {
	c.mu.Lock()
	defer c.mu.Unlock()

	physicalTime := time.Now().UnixNano()

	if physicalTime > c.last.WallTime {
		// Physical time has advanced - use it
		c.last = Timestamp{
			WallTime: physicalTime,
			Logical:  0,
			NodeID:   c.nodeID,
		}
	} else {
		// Physical time hasn't advanced - increment logical
		c.last = Timestamp{
			WallTime: c.last.WallTime,
			Logical:  c.last.Logical + 1,
			NodeID:   c.nodeID,
		}
	}

	return c.last
}

// Update updates the clock based on a received timestamp
// This is called when receiving a message from another node
func (c *Clock) Update(received Timestamp) Timestamp {
	c.mu.Lock()
	defer c.mu.Unlock()

	physicalTime := time.Now().UnixNano()

	// Take the maximum of local, received, and physical time
	if physicalTime > c.last.WallTime && physicalTime > received.WallTime {
		// Physical time is ahead - use it
		c.last = Timestamp{
			WallTime: physicalTime,
			Logical:  0,
			NodeID:   c.nodeID,
		}
	} else if c.last.WallTime > physicalTime && c.last.WallTime > received.WallTime {
		// Local clock is ahead - increment logical
		c.last = Timestamp{
			WallTime: c.last.WallTime,
			Logical:  c.last.Logical + 1,
			NodeID:   c.nodeID,
		}
	} else if received.WallTime > physicalTime && received.WallTime > c.last.WallTime {
		// Received is ahead - use it with incremented logical
		c.last = Timestamp{
			WallTime: received.WallTime,
			Logical:  received.Logical + 1,
			NodeID:   c.nodeID,
		}
	} else if c.last.WallTime == received.WallTime {
		// Same wall time - take max logical and increment
		maxLogical := c.last.Logical
		if received.Logical > maxLogical {
			maxLogical = received.Logical
		}
		c.last = Timestamp{
			WallTime: c.last.WallTime,
			Logical:  maxLogical + 1,
			NodeID:   c.nodeID,
		}
	}

	return c.last
}

// Compare compares two timestamps
// Returns:
//   -1 if a < b
//    0 if a == b
//    1 if a > b
func Compare(a, b Timestamp) int {
	// Compare wall time first
	if a.WallTime < b.WallTime {
		return -1
	}
	if a.WallTime > b.WallTime {
		return 1
	}

	// Wall times equal - compare logical
	if a.Logical < b.Logical {
		return -1
	}
	if a.Logical > b.Logical {
		return 1
	}

	// Both equal - compare node ID (arbitrary but deterministic)
	if a.NodeID < b.NodeID {
		return -1
	}
	if a.NodeID > b.NodeID {
		return 1
	}

	return 0
}

// IsAfter returns true if a is after b
func IsAfter(a, b Timestamp) bool {
	return Compare(a, b) > 0
}

// IsBefore returns true if a is before b
func IsBefore(a, b Timestamp) bool {
	return Compare(a, b) < 0
}
```

#### Create `internal/hlc/clock_test.go`

```go
package hlc

import (
	"testing"
	"time"
)

func TestNow(t *testing.T) {
	clock := NewClock("node-1")

	ts1 := clock.Now()
	ts2 := clock.Now()

	// ts2 should be after ts1
	if !IsAfter(ts2, ts1) {
		t.Errorf("ts2 should be after ts1")
	}
}

func TestUpdate(t *testing.T) {
	clock1 := NewClock("node-1")
	clock2 := NewClock("node-2")

	// Node 1 generates event
	ts1 := clock1.Now()

	// Node 2 receives and updates
	ts2 := clock2.Update(ts1)

	// ts2 should be after ts1
	if !IsAfter(ts2, ts1) {
		t.Errorf("ts2 should be after ts1 after update")
	}
}

func TestCompare(t *testing.T) {
	tests := []struct {
		a, b     Timestamp
		expected int
	}{
		{
			Timestamp{WallTime: 100, Logical: 0, NodeID: "a"},
			Timestamp{WallTime: 200, Logical: 0, NodeID: "a"},
			-1,
		},
		{
			Timestamp{WallTime: 100, Logical: 5, NodeID: "a"},
			Timestamp{WallTime: 100, Logical: 3, NodeID: "a"},
			1,
		},
		{
			Timestamp{WallTime: 100, Logical: 0, NodeID: "a"},
			Timestamp{WallTime: 100, Logical: 0, NodeID: "b"},
			-1, // "a" < "b"
		},
	}

	for _, tt := range tests {
		result := Compare(tt.a, tt.b)
		if result != tt.expected {
			t.Errorf("Compare(%v, %v) = %d, want %d", tt.a, tt.b, result, tt.expected)
		}
	}
}

func TestMonotonicity(t *testing.T) {
	clock := NewClock("node-1")
	var last Timestamp

	// Generate many timestamps rapidly
	for i := 0; i < 1000; i++ {
		ts := clock.Now()
		if i > 0 && !IsAfter(ts, last) {
			t.Errorf("Timestamp %d not after previous", i)
		}
		last = ts
	}
}
```

### Verification
```bash
go test ./internal/hlc/... -v
```

---

## 1.5 Storage Layer

### Concept
We use **BadgerDB** as our storage engine. It's a pure-Go LSM-tree database with:
- Fast key-value operations
- Built-in compaction
- Transactions
- Iterator support

We create an abstraction layer so we can swap storage engines later.

### Learning Resources
- [BadgerDB Documentation](https://dgraph.io/docs/badger/)
- [LSM Trees Explained](https://www.igvita.com/2012/02/06/sstable-and-log-structured-storage-leveldb/)

### Implementation

Add dependency:
```bash
go get github.com/dgraph-io/badger/v4
```

#### Create `internal/storage/storage.go` (interface)

```go
package storage

import (
	"github.com/yourusername/strangedb/internal/hlc"
)

// Record represents a stored value with metadata
type Record struct {
	Key       string        `json:"key"`
	Value     []byte        `json:"value"`
	Timestamp hlc.Timestamp `json:"timestamp"`
	Tombstone bool          `json:"tombstone"`
}

// Storage is the interface for the storage layer
type Storage interface {
	// Open opens the storage
	Open() error

	// Close closes the storage
	Close() error

	// Get retrieves a record by key
	Get(key string) (*Record, error)

	// Set stores a record
	Set(record *Record) error

	// Delete marks a key as deleted (tombstone)
	Delete(key string, timestamp hlc.Timestamp) error

	// Exists checks if a key exists (and is not tombstoned)
	Exists(key string) (bool, error)
}
```

#### Create `internal/storage/badger.go`

```go
package storage

import (
	"encoding/json"
	"errors"
	"path/filepath"

	"github.com/dgraph-io/badger/v4"
	"github.com/yourusername/strangedb/internal/hlc"
)

var (
	ErrKeyNotFound = errors.New("key not found")
	ErrKeyDeleted  = errors.New("key deleted")
)

// BadgerStorage implements Storage using BadgerDB
type BadgerStorage struct {
	db      *badger.DB
	dataDir string
}

// NewBadgerStorage creates a new BadgerDB storage
func NewBadgerStorage(dataDir string) *BadgerStorage {
	return &BadgerStorage{
		dataDir: dataDir,
	}
}

func (s *BadgerStorage) Open() error {
	opts := badger.DefaultOptions(s.dataDir)
	opts.Logger = nil // Disable badger's internal logging

	db, err := badger.Open(opts)
	if err != nil {
		return err
	}

	s.db = db
	return nil
}

func (s *BadgerStorage) Close() error {
	if s.db != nil {
		return s.db.Close()
	}
	return nil
}

// Key prefix for data records
const dataPrefix = "d:"

func dataKey(key string) []byte {
	return []byte(dataPrefix + key)
}

func (s *BadgerStorage) Get(key string) (*Record, error) {
	var record Record

	err := s.db.View(func(txn *badger.Txn) error {
		item, err := txn.Get(dataKey(key))
		if err == badger.ErrKeyNotFound {
			return ErrKeyNotFound
		}
		if err != nil {
			return err
		}

		return item.Value(func(val []byte) error {
			return json.Unmarshal(val, &record)
		})
	})

	if err != nil {
		return nil, err
	}

	// Check for tombstone
	if record.Tombstone {
		return nil, ErrKeyDeleted
	}

	return &record, nil
}

func (s *BadgerStorage) Set(record *Record) error {
	data, err := json.Marshal(record)
	if err != nil {
		return err
	}

	return s.db.Update(func(txn *badger.Txn) error {
		return txn.Set(dataKey(record.Key), data)
	})
}

func (s *BadgerStorage) Delete(key string, timestamp hlc.Timestamp) error {
	record := &Record{
		Key:       key,
		Value:     nil,
		Timestamp: timestamp,
		Tombstone: true,
	}

	data, err := json.Marshal(record)
	if err != nil {
		return err
	}

	return s.db.Update(func(txn *badger.Txn) error {
		return txn.Set(dataKey(key), data)
	})
}

func (s *BadgerStorage) Exists(key string) (bool, error) {
	var exists bool

	err := s.db.View(func(txn *badger.Txn) error {
		item, err := txn.Get(dataKey(key))
		if err == badger.ErrKeyNotFound {
			exists = false
			return nil
		}
		if err != nil {
			return err
		}

		// Check for tombstone
		var record Record
		err = item.Value(func(val []byte) error {
			return json.Unmarshal(val, &record)
		})
		if err != nil {
			return err
		}

		exists = !record.Tombstone
		return nil
	})

	return exists, err
}

// GetRaw returns the record even if tombstoned (for replication)
func (s *BadgerStorage) GetRaw(key string) (*Record, error) {
	var record Record

	err := s.db.View(func(txn *badger.Txn) error {
		item, err := txn.Get(dataKey(key))
		if err == badger.ErrKeyNotFound {
			return ErrKeyNotFound
		}
		if err != nil {
			return err
		}

		return item.Value(func(val []byte) error {
			return json.Unmarshal(val, &record)
		})
	})

	if err != nil {
		return nil, err
	}

	return &record, nil
}
```

#### Create `internal/storage/storage_test.go`

```go
package storage

import (
	"os"
	"testing"

	"github.com/yourusername/strangedb/internal/hlc"
)

func setupTestStorage(t *testing.T) *BadgerStorage {
	dir, err := os.MkdirTemp("", "strangedb-test-*")
	if err != nil {
		t.Fatal(err)
	}

	storage := NewBadgerStorage(dir)
	if err := storage.Open(); err != nil {
		t.Fatal(err)
	}

	t.Cleanup(func() {
		storage.Close()
		os.RemoveAll(dir)
	})

	return storage
}

func TestSetAndGet(t *testing.T) {
	storage := setupTestStorage(t)
	clock := hlc.NewClock("test-node")

	// Set a value
	record := &Record{
		Key:       "test-key",
		Value:     []byte("test-value"),
		Timestamp: clock.Now(),
		Tombstone: false,
	}

	err := storage.Set(record)
	if err != nil {
		t.Fatalf("Set failed: %v", err)
	}

	// Get the value
	retrieved, err := storage.Get("test-key")
	if err != nil {
		t.Fatalf("Get failed: %v", err)
	}

	if string(retrieved.Value) != "test-value" {
		t.Errorf("Expected 'test-value', got '%s'", string(retrieved.Value))
	}
}

func TestDelete(t *testing.T) {
	storage := setupTestStorage(t)
	clock := hlc.NewClock("test-node")

	// Set a value
	record := &Record{
		Key:       "delete-me",
		Value:     []byte("value"),
		Timestamp: clock.Now(),
		Tombstone: false,
	}
	storage.Set(record)

	// Delete it
	err := storage.Delete("delete-me", clock.Now())
	if err != nil {
		t.Fatalf("Delete failed: %v", err)
	}

	// Get should return ErrKeyDeleted
	_, err = storage.Get("delete-me")
	if err != ErrKeyDeleted {
		t.Errorf("Expected ErrKeyDeleted, got %v", err)
	}
}

func TestKeyNotFound(t *testing.T) {
	storage := setupTestStorage(t)

	_, err := storage.Get("nonexistent")
	if err != ErrKeyNotFound {
		t.Errorf("Expected ErrKeyNotFound, got %v", err)
	}
}
```

### Verification
```bash
go test ./internal/storage/... -v
```

---

## 1.6 HTTP API Server

### Concept
We expose a REST API for client operations:
- `POST /api/v1/kv` - Set a key
- `GET /api/v1/kv/{key}` - Get a key
- `DELETE /api/v1/kv/{key}` - Delete a key
- `GET /health` - Health check

### Implementation

Add dependency (using Fiber for speed, but you can use standard library):
```bash
go get github.com/gofiber/fiber/v2
```

#### Create `internal/transport/http/server.go`

```go
package http

import (
	"fmt"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/logger"
	"github.com/gofiber/fiber/v2/middleware/recover"
)

type Server struct {
	app     *fiber.App
	handler *Handler
	port    int
}

func NewServer(handler *Handler, port int) *Server {
	app := fiber.New(fiber.Config{
		AppName:      "StrangeDB",
		ErrorHandler: customErrorHandler,
	})

	// Middleware
	app.Use(recover.New())
	app.Use(logger.New())

	// Routes
	app.Get("/health", handler.Health)

	api := app.Group("/api/v1")
	api.Post("/kv", handler.SetKey)
	api.Get("/kv/:key", handler.GetKey)
	api.Delete("/kv/:key", handler.DeleteKey)
	api.Get("/status", handler.Status)

	return &Server{
		app:     app,
		handler: handler,
		port:    port,
	}
}

func (s *Server) Start() error {
	return s.app.Listen(fmt.Sprintf(":%d", s.port))
}

func (s *Server) Shutdown() error {
	return s.app.Shutdown()
}

func customErrorHandler(c *fiber.Ctx, err error) error {
	code := fiber.StatusInternalServerError
	if e, ok := err.(*fiber.Error); ok {
		code = e.Code
	}

	return c.Status(code).JSON(fiber.Map{
		"error": err.Error(),
	})
}
```

#### Create `internal/transport/http/handlers.go`

```go
package http

import (
	"encoding/base64"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/yourusername/strangedb/internal/hlc"
	"github.com/yourusername/strangedb/internal/storage"
)

type Handler struct {
	storage storage.Storage
	clock   *hlc.Clock
	nodeID  string
	startTime time.Time
}

func NewHandler(storage storage.Storage, clock *hlc.Clock, nodeID string) *Handler {
	return &Handler{
		storage:   storage,
		clock:     clock,
		nodeID:    nodeID,
		startTime: time.Now(),
	}
}

// SetKeyRequest is the request body for setting a key
type SetKeyRequest struct {
	Key   string `json:"key"`
	Value string `json:"value"` // base64 encoded
}

// SetKeyResponse is the response for setting a key
type SetKeyResponse struct {
	Success   bool          `json:"success"`
	Key       string        `json:"key"`
	Timestamp hlc.Timestamp `json:"timestamp"`
}

func (h *Handler) SetKey(c *fiber.Ctx) error {
	var req SetKeyRequest
	if err := c.BodyParser(&req); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Invalid request body")
	}

	if req.Key == "" {
		return fiber.NewError(fiber.StatusBadRequest, "Key is required")
	}

	// Decode base64 value
	value, err := base64.StdEncoding.DecodeString(req.Value)
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "Value must be base64 encoded")
	}

	// Create record with HLC timestamp
	timestamp := h.clock.Now()
	record := &storage.Record{
		Key:       req.Key,
		Value:     value,
		Timestamp: timestamp,
		Tombstone: false,
	}

	// Store it
	if err := h.storage.Set(record); err != nil {
		return fiber.NewError(fiber.StatusInternalServerError, err.Error())
	}

	return c.JSON(SetKeyResponse{
		Success:   true,
		Key:       req.Key,
		Timestamp: timestamp,
	})
}

// GetKeyResponse is the response for getting a key
type GetKeyResponse struct {
	Key       string        `json:"key"`
	Value     string        `json:"value"` // base64 encoded
	Timestamp hlc.Timestamp `json:"timestamp"`
	Node      string        `json:"node"`
}

func (h *Handler) GetKey(c *fiber.Ctx) error {
	key := c.Params("key")
	if key == "" {
		return fiber.NewError(fiber.StatusBadRequest, "Key is required")
	}

	record, err := h.storage.Get(key)
	if err == storage.ErrKeyNotFound {
		return fiber.NewError(fiber.StatusNotFound, "Key not found")
	}
	if err == storage.ErrKeyDeleted {
		return fiber.NewError(fiber.StatusNotFound, "Key deleted")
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

// DeleteKeyResponse is the response for deleting a key
type DeleteKeyResponse struct {
	Success   bool   `json:"success"`
	Key       string `json:"key"`
	Tombstone bool   `json:"tombstone_created"`
}

func (h *Handler) DeleteKey(c *fiber.Ctx) error {
	key := c.Params("key")
	if key == "" {
		return fiber.NewError(fiber.StatusBadRequest, "Key is required")
	}

	timestamp := h.clock.Now()
	if err := h.storage.Delete(key, timestamp); err != nil {
		return fiber.NewError(fiber.StatusInternalServerError, err.Error())
	}

	return c.JSON(DeleteKeyResponse{
		Success:   true,
		Key:       key,
		Tombstone: true,
	})
}

// HealthResponse is the response for health check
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

// StatusResponse is the response for node status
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

### Verification
Test with curl after starting the server.

---

## 1.7 Node Lifecycle & Main Entry Point

### Create `internal/node/node.go`

```go
package node

import (
	"context"
	"os"
	"os/signal"
	"syscall"

	"github.com/yourusername/strangedb/internal/config"
	"github.com/yourusername/strangedb/internal/hlc"
	"github.com/yourusername/strangedb/internal/storage"
	httpTransport "github.com/yourusername/strangedb/internal/transport/http"
)

type Node struct {
	cfg     *config.Config
	storage storage.Storage
	clock   *hlc.Clock
	server  *httpTransport.Server
}

func New(cfg *config.Config) (*Node, error) {
	// Initialize storage
	store := storage.NewBadgerStorage(cfg.DataDir)

	// Initialize HLC
	clock := hlc.NewClock(cfg.NodeID)

	// Initialize HTTP handler and server
	handler := httpTransport.NewHandler(store, clock, cfg.NodeID)
	server := httpTransport.NewServer(handler, cfg.HTTPPort)

	return &Node{
		cfg:     cfg,
		storage: store,
		clock:   clock,
		server:  server,
	}, nil
}

func (n *Node) Start(ctx context.Context) error {
	// Open storage
	if err := n.storage.Open(); err != nil {
		return err
	}

	// Start HTTP server in goroutine
	errCh := make(chan error, 1)
	go func() {
		errCh <- n.server.Start()
	}()

	// Wait for shutdown signal or error
	select {
	case err := <-errCh:
		return err
	case <-ctx.Done():
		return n.Shutdown()
	}
}

func (n *Node) Shutdown() error {
	if err := n.server.Shutdown(); err != nil {
		return err
	}
	return n.storage.Close()
}

// Run starts the node and handles graceful shutdown
func Run(cfg *config.Config) error {
	node, err := New(cfg)
	if err != nil {
		return err
	}

	// Setup signal handling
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

### Create `cmd/strangedb/main.go`

```go
package main

import (
	"fmt"
	"os"

	"github.com/yourusername/strangedb/internal/config"
	"github.com/yourusername/strangedb/internal/node"
)

func main() {
	cfg := config.Load()

	fmt.Printf("Starting StrangeDB node %s on port %d\n", cfg.NodeID, cfg.HTTPPort)

	if err := node.Run(cfg); err != nil {
		fmt.Fprintf(os.Stderr, "Error: %v\n", err)
		os.Exit(1)
	}
}
```

---

## 1.8 Docker Support

### Create `deployments/docker/Dockerfile`

```dockerfile
# Build stage
FROM golang:1.21-alpine AS builder

WORKDIR /app

# Copy go mod files
COPY go.mod go.sum ./
RUN go mod download

# Copy source
COPY . .

# Build
RUN CGO_ENABLED=0 GOOS=linux go build -o strangedb ./cmd/strangedb

# Runtime stage
FROM alpine:3.19

WORKDIR /app

# Copy binary
COPY --from=builder /app/strangedb .

# Create data directory
RUN mkdir -p /data

# Expose ports
EXPOSE 9000 9001

# Set environment
ENV STRANGE_DATA_DIR=/data
ENV STRANGE_HTTP_PORT=9000
ENV STRANGE_GRPC_PORT=9001

# Run
CMD ["./strangedb"]
```

---

## 1.9 Testing Everything Together

### Manual Testing

```bash
# Build and run
make build
./build/strangedb --http-port 9000 --data-dir ./data

# In another terminal:

# Set a key
curl -X POST http://localhost:9000/api/v1/kv \
  -H "Content-Type: application/json" \
  -d '{"key": "greeting", "value": "SGVsbG8gV29ybGQh"}'
# Note: "SGVsbG8gV29ybGQh" = base64("Hello World!")

# Get the key
curl http://localhost:9000/api/v1/kv/greeting

# Delete the key
curl -X DELETE http://localhost:9000/api/v1/kv/greeting

# Health check
curl http://localhost:9000/health
```

---

## ✅ Phase 1 Checklist

Before moving to Phase 2, verify:

- [ ] `make build` produces binary without errors
- [ ] `make test` passes all tests
- [ ] Can SET a key via HTTP API
- [ ] Can GET a key via HTTP API
- [ ] Can DELETE a key via HTTP API
- [ ] Health endpoint returns healthy
- [ ] Graceful shutdown works (Ctrl+C)
- [ ] Data persists after restart
- [ ] Docker build works

---

## 🎉 Congratulations!

You've built the foundation of StrangeDB! You now have:
- A working single-node key-value store
- Hybrid Logical Clocks for ordering
- Persistent storage with BadgerDB
- A REST API for client access

**Next:** [Phase 2: Distributed Core](02_distributed.md) - Turn this into a cluster!
