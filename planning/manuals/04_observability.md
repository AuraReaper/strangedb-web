# Phase 4: Observability & CLI - Instruction Manual

> 📋 **Task Checklist:** See [phase4_observability.md](../phases/phase4_observability.md) for the full breakdown

## 🎯 Phase Overview

In this phase, you'll add **monitoring and a beautiful CLI**.

**What you'll learn:**
- Prometheus metrics integration
- OpenTelemetry tracing
- Building TUIs with Bubble Tea
- Structured logging

**End result:** Full observability and a gorgeous terminal client.

---

## 4.1 Prometheus Metrics

### Concept
**Prometheus** is the industry standard for metrics:
- Counter: Values that only go up (requests, errors)
- Gauge: Values that go up and down (connections, keys)
- Histogram: Distribution of values (latency)

### Implementation

Add dependency:
```bash
go get github.com/prometheus/client_golang/prometheus
go get github.com/prometheus/client_golang/prometheus/promhttp
```

#### Create `internal/telemetry/metrics.go`

```go
package telemetry

import (
	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promauto"
)

var (
	// Request metrics
	RequestsTotal = promauto.NewCounterVec(
		prometheus.CounterOpts{
			Name: "strangedb_requests_total",
			Help: "Total number of requests",
		},
		[]string{"operation", "status"},
	)

	RequestDuration = promauto.NewHistogramVec(
		prometheus.HistogramOpts{
			Name:    "strangedb_request_duration_seconds",
			Help:    "Request duration in seconds",
			Buckets: prometheus.DefBuckets,
		},
		[]string{"operation"},
	)

	// Storage metrics
	KeysTotal = promauto.NewGauge(prometheus.GaugeOpts{
		Name: "strangedb_keys_total",
		Help: "Total number of keys stored",
	})

	StorageBytes = promauto.NewGauge(prometheus.GaugeOpts{
		Name: "strangedb_storage_bytes",
		Help: "Storage size in bytes",
	})

	// Cluster metrics
	NodesTotal = promauto.NewGauge(prometheus.GaugeOpts{
		Name: "strangedb_nodes_total",
		Help: "Total number of nodes in cluster",
	})

	GossipMessagesTotal = promauto.NewCounterVec(
		prometheus.CounterOpts{
			Name: "strangedb_gossip_messages_total",
			Help: "Total gossip messages",
		},
		[]string{"type"},
	)

	// Replication metrics
	ReplicationLagSeconds = promauto.NewGaugeVec(
		prometheus.GaugeOpts{
			Name: "strangedb_replication_lag_seconds",
			Help: "Replication lag in seconds",
		},
		[]string{"node"},
	)

	ReadRepairsTotal = promauto.NewCounter(prometheus.CounterOpts{
		Name: "strangedb_read_repairs_total",
		Help: "Total read repairs performed",
	})
)

// RecordRequest records a request metric
func RecordRequest(operation, status string, duration float64) {
	RequestsTotal.WithLabelValues(operation, status).Inc()
	RequestDuration.WithLabelValues(operation).Observe(duration)
}
```

#### Add `/metrics` endpoint

```go
// In your HTTP server setup:
import "github.com/prometheus/client_golang/prometheus/promhttp"

// Add route
app.Get("/metrics", adaptor.HTTPHandler(promhttp.Handler()))
```

---

## 4.2 strange-cli with Bubble Tea

### Concept
**Bubble Tea** is a Go framework for building terminal UIs:
- Uses the Elm Architecture (Model-Update-View)
- Handles keyboard input
- Supports styling with Lip Gloss

### Learning Resources
- [Bubble Tea Basics](https://github.com/charmbracelet/bubbletea?tab=readme-ov-file#bubble-tea-basics)
- [Bubble Tea Examples](https://github.com/charmbracelet/bubbletea/tree/master/examples)

### Implementation

Add dependencies:
```bash
go get github.com/charmbracelet/bubbletea
go get github.com/charmbracelet/bubbles/...
go get github.com/charmbracelet/lipgloss
```

#### Create `cli/main.go`

```go
package main

import (
	"flag"
	"fmt"
	"os"
	"strings"

	tea "github.com/charmbracelet/bubbletea"
)

func main() {
	urls := flag.String("urls", "http://localhost:9000", "Comma-separated node URLs")
	flag.Parse()

	nodeURLs := strings.Split(*urls, ",")

	model := NewModel(nodeURLs)

	p := tea.NewProgram(model, tea.WithAltScreen())
	if _, err := p.Run(); err != nil {
		fmt.Fprintf(os.Stderr, "Error: %v\n", err)
		os.Exit(1)
	}
}
```

#### Create `cli/model.go`

```go
package main

import (
	"time"

	"github.com/charmbracelet/bubbles/spinner"
	"github.com/charmbracelet/bubbles/textinput"
	tea "github.com/charmbracelet/bubbletea"
	"github.com/charmbracelet/lipgloss"
)

// Tab represents a view tab
type Tab int

const (
	TabCluster Tab = iota
	TabKeys
	TabMetrics
	TabHelp
)

// Model is the Bubble Tea model
type Model struct {
	nodeURLs    []string
	activeTab   Tab
	width       int
	height      int
	loading     bool
	spinner     spinner.Model
	keyInput    textinput.Model
	valueInput  textinput.Model
	clusterData *ClusterData
	err         error
}

type ClusterData struct {
	Nodes []NodeStatus
}

type NodeStatus struct {
	URL    string
	Status string
	Keys   int
}

func NewModel(nodeURLs []string) Model {
	s := spinner.New()
	s.Spinner = spinner.Dot
	s.Style = lipgloss.NewStyle().Foreground(lipgloss.Color("205"))

	ki := textinput.New()
	ki.Placeholder = "Enter key..."
	ki.Focus()

	vi := textinput.New()
	vi.Placeholder = "Enter value..."

	return Model{
		nodeURLs:  nodeURLs,
		activeTab: TabCluster,
		spinner:   s,
		keyInput:  ki,
		valueInput: vi,
		loading:   true,
	}
}

func (m Model) Init() tea.Cmd {
	return tea.Batch(
		m.spinner.Tick,
		m.fetchClusterData(),
	)
}

func (m Model) Update(msg tea.Msg) (tea.Model, tea.Cmd) {
	switch msg := msg.(type) {
	case tea.KeyMsg:
		switch msg.String() {
		case "ctrl+c", "q":
			return m, tea.Quit
		case "tab":
			m.activeTab = (m.activeTab + 1) % 4
		case "1":
			m.activeTab = TabCluster
		case "2":
			m.activeTab = TabKeys
		case "3":
			m.activeTab = TabMetrics
		case "?":
			m.activeTab = TabHelp
		}

	case tea.WindowSizeMsg:
		m.width = msg.Width
		m.height = msg.Height

	case clusterDataMsg:
		m.loading = false
		m.clusterData = &msg.data
		return m, m.tick()

	case errMsg:
		m.loading = false
		m.err = msg.err
		return m, m.tick()

	case tickMsg:
		return m, m.fetchClusterData()

	case spinner.TickMsg:
		var cmd tea.Cmd
		m.spinner, cmd = m.spinner.Update(msg)
		return m, cmd
	}

	// Update text inputs if on keys tab
	if m.activeTab == TabKeys {
		var cmd tea.Cmd
		m.keyInput, cmd = m.keyInput.Update(msg)
		return m, cmd
	}

	return m, nil
}

type clusterDataMsg struct{ data ClusterData }
type errMsg struct{ err error }
type tickMsg struct{}

func (m Model) fetchClusterData() tea.Cmd {
	return func() tea.Msg {
		// Fetch from first available node
		// In real implementation, make HTTP request
		data := ClusterData{
			Nodes: []NodeStatus{
				{URL: m.nodeURLs[0], Status: "healthy", Keys: 1234},
			},
		}
		return clusterDataMsg{data: data}
	}
}

func (m Model) tick() tea.Cmd {
	return tea.Tick(5*time.Second, func(t time.Time) tea.Msg {
		return tickMsg{}
	})
}
```

#### Create `cli/view.go`

```go
package main

import (
	"fmt"
	"strings"

	"github.com/charmbracelet/lipgloss"
)

var (
	// Colors
	primaryColor   = lipgloss.Color("#7C3AED")
	secondaryColor = lipgloss.Color("#10B981")
	dangerColor    = lipgloss.Color("#EF4444")
	mutedColor     = lipgloss.Color("#6B7280")

	// Styles
	titleStyle = lipgloss.NewStyle().
			Bold(true).
			Foreground(primaryColor)

	tabStyle = lipgloss.NewStyle().
			Padding(0, 2).
			Foreground(mutedColor)

	activeTabStyle = lipgloss.NewStyle().
			Padding(0, 2).
			Foreground(primaryColor).
			Bold(true).
			Underline(true)

	boxStyle = lipgloss.NewStyle().
			Border(lipgloss.RoundedBorder()).
			BorderForeground(primaryColor).
			Padding(1, 2)

	healthyStyle = lipgloss.NewStyle().Foreground(secondaryColor)
	unhealthyStyle = lipgloss.NewStyle().Foreground(dangerColor)
)

func (m Model) View() string {
	var b strings.Builder

	// Logo
	b.WriteString(m.renderLogo())
	b.WriteString("\n")

	// Tabs
	b.WriteString(m.renderTabs())
	b.WriteString("\n\n")

	// Content
	switch m.activeTab {
	case TabCluster:
		b.WriteString(m.renderClusterView())
	case TabKeys:
		b.WriteString(m.renderKeysView())
	case TabMetrics:
		b.WriteString(m.renderMetricsView())
	case TabHelp:
		b.WriteString(m.renderHelpView())
	}

	// Footer
	b.WriteString("\n")
	b.WriteString(m.renderFooter())

	return b.String()
}

func (m Model) renderLogo() string {
	logo := `
███████╗████████╗██████╗  █████╗ ███╗   ██╗ ██████╗ ███████╗
██╔════╝╚══██╔══╝██╔══██╗██╔══██╗████╗  ██║██╔════╝ ██╔════╝
███████╗   ██║   ██████╔╝███████║██╔██╗ ██║██║  ███╗█████╗  
╚════██║   ██║   ██╔══██╗██╔══██║██║╚██╗██║██║   ██║██╔══╝  
███████║   ██║   ██║  ██║██║  ██║██║ ╚████║╚██████╔╝███████╗
╚══════╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═══╝ ╚═════╝ ╚══════╝
                                                         DB`
	return titleStyle.Render(logo)
}

func (m Model) renderTabs() string {
	tabs := []string{"[1] Cluster", "[2] Keys", "[3] Metrics", "[?] Help"}
	var rendered []string

	for i, t := range tabs {
		if Tab(i) == m.activeTab {
			rendered = append(rendered, activeTabStyle.Render(t))
		} else {
			rendered = append(rendered, tabStyle.Render(t))
		}
	}

	return lipgloss.JoinHorizontal(lipgloss.Top, rendered...)
}

func (m Model) renderClusterView() string {
	if m.loading {
		return m.spinner.View() + " Loading cluster status..."
	}

	if m.clusterData == nil {
		return "No cluster data"
	}

	var b strings.Builder
	b.WriteString(titleStyle.Render("Cluster Status"))
	b.WriteString("\n\n")

	for _, node := range m.clusterData.Nodes {
		status := "●"
		if node.Status == "healthy" {
			status = healthyStyle.Render(status)
		} else {
			status = unhealthyStyle.Render(status)
		}

		b.WriteString(fmt.Sprintf("%s  %s  Keys: %d\n",
			status, node.URL, node.Keys))
	}

	return boxStyle.Render(b.String())
}

func (m Model) renderKeysView() string {
	var b strings.Builder
	b.WriteString(titleStyle.Render("Key Operations"))
	b.WriteString("\n\n")

	b.WriteString("Key: ")
	b.WriteString(m.keyInput.View())
	b.WriteString("\n\n")

	b.WriteString("Press Enter to GET, Ctrl+S to SET, Ctrl+D to DELETE")

	return boxStyle.Render(b.String())
}

func (m Model) renderMetricsView() string {
	return boxStyle.Render("Metrics view - Coming soon!")
}

func (m Model) renderHelpView() string {
	help := `
Keyboard Shortcuts:
  1, 2, 3    Switch tabs
  Tab        Next tab
  q          Quit
  ?          Help

Key Operations:
  Enter      Get key
  Ctrl+S     Set key
  Ctrl+D     Delete key
`
	return boxStyle.Render(help)
}

func (m Model) renderFooter() string {
	return lipgloss.NewStyle().
		Foreground(mutedColor).
		Render("Press q to quit")
}
```

---

## 4.4 Wiring It All Together - Integration

> [!IMPORTANT]
> Without this, metrics won't work and CLI won't connect properly!

### Add Metrics to HTTP Server

Update `internal/transport/http/server.go`:

```go
package http

import (
    "fmt"

    "github.com/gofiber/fiber/v2"
    "github.com/gofiber/fiber/v2/middleware/logger"
    "github.com/gofiber/fiber/v2/middleware/recover"
    "github.com/gofiber/adaptor/v2"
    "github.com/prometheus/client_golang/prometheus/promhttp"
)

func NewServer(handler *Handler, port int) *Server {
    app := fiber.New(fiber.Config{
        AppName:      "StrangeDB",
        ErrorHandler: customErrorHandler,
    })

    app.Use(recover.New())
    app.Use(logger.New())
    
    // NEW: Add metrics middleware
    app.Use(metricsMiddleware())

    // NEW: Prometheus metrics endpoint
    app.Get("/metrics", adaptor.HTTPHandler(promhttp.Handler()))

    app.Get("/health", handler.Health)

    api := app.Group("/api/v1")
    api.Post("/kv", handler.SetKey)
    api.Get("/kv/:key", handler.GetKey)
    api.Delete("/kv/:key", handler.DeleteKey)
    api.Get("/status", handler.Status)
    
    // NEW: Cluster info endpoints for CLI
    api.Get("/cluster/status", handler.ClusterStatus)
    api.Get("/cluster/ring", handler.RingStats)

    return &Server{
        app:     app,
        handler: handler,
        port:    port,
    }
}

// NEW: Metrics middleware
func metricsMiddleware() fiber.Handler {
    return func(c *fiber.Ctx) error {
        start := time.Now()
        
        err := c.Next()
        
        duration := time.Since(start).Seconds()
        status := "success"
        if err != nil {
            status = "error"
        }
        
        telemetry.RecordRequest(c.Method(), status, duration)
        
        return err
    }
}
```

### Add Cluster Endpoints to Handler

Update `internal/transport/http/handlers.go` to add cluster info endpoints:

> [!NOTE]
> This matches the actual implementation already in the codebase.

```go
// Add to handlers.go

type ClusterStatusResponse struct {
    NodeID  string       `json:"node_id"`
    Members []MemberInfo `json:"members"`
    Total   int          `json:"total"`
}

type MemberInfo struct {
    NodeID string `json:"node_id"`
    Addr   string `json:"addr"`
    Status string `json:"status"`
}

func (h *Handler) ClusterStatus(c *fiber.Ctx) error {
    var members []MemberInfo

    if h.gossiper != nil {
        for _, addr := range h.gossiper.GetMembers() {
            members = append(members, MemberInfo{
                NodeID: addr,
                Addr:   addr,
                Status: "alive",
            })
        }
    }

    return c.JSON(ClusterStatusResponse{
        NodeID:  h.nodeID,
        Members: members,
        Total:   len(members),
    })
}
```


### Update Handler to Include Ring and Gossiper

> [!IMPORTANT]
> The handler was already updated in Phase 2 with ring and gossiper. Verify your code matches this signature exactly!

```go
type Handler struct {
    coordinator *coordinator.Coordinator
    clock       *hlc.Clock
    nodeID      string
    startTime   time.Time
    gossiper    *gossip.Gossiper          // Added for cluster endpoints
    ring        *ring.ConsistentHashRing  // Added for cluster endpoints
}

// IMPORTANT: Parameter order is gossiper BEFORE ring!
func NewHandler(
    coord *coordinator.Coordinator,
    clock *hlc.Clock,
    nodeID string,
    gossiper *gossip.Gossiper,            // gossiper comes BEFORE ring
    ring *ring.ConsistentHashRing,        // ring comes AFTER gossiper
) *Handler {
    return &Handler{
        coordinator: coord,
        clock:       clock,
        nodeID:      nodeID,
        startTime:   time.Now(),
        gossiper:    gossiper,
        ring:        ring,
    }
}
```

### Update node.go to Pass Ring and Gossiper

```go
// In node.go New() function:
handler := httpTransport.NewHandler(
    coord,
    clock,
    cfg.NodeID,
    gossiper,     // gossiper comes BEFORE ring
    hashring,     // ring comes AFTER gossiper
)
```

### CLI Directory Structure

Create the CLI as a separate module:

```
cmd/
├── strangedb/
│   └── main.go
└── strange-cli/       # NEW
    └── main.go

cli/                   # NEW - CLI implementation
├── main.go
├── model.go
├── view.go
└── client.go          # HTTP client for talking to nodes
```

---

## ✅ Phase 4 Checklist

Before moving to Phase 5, verify:

**Component Implementation:**
- [ ] Prometheus metrics module created
- [ ] CLI model/view/client created

**Integration (CRITICAL):**
- [ ] `/metrics` endpoint added to HTTP server
- [ ] Metrics middleware recording requests
- [ ] Cluster status endpoints added
- [ ] Handler updated with ring/gossiper references
- [ ] node.go passes ring/gossiper to handler

**Verification:**
- [ ] `/metrics` endpoint exposes Prometheus metrics
- [ ] strange-cli launches without errors
- [ ] `curl http://localhost:9000/api/v1/cluster/status` works
- [ ] Can view cluster status in CLI
- [ ] Tab navigation works
- [ ] ASCII logo displays correctly
- [ ] All tests pass

---

**Next:** [Phase 5: Web Dashboard](05_webui.md)
