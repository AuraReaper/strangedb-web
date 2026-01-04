# Phase 5: Web Dashboard & Experience

**Goal:** Web-based monitoring and management

**Duration:** ~2 weeks

**Prerequisites:** Phase 4 complete

---

## Objectives

By the end of this phase, you will have:
- Next.js web dashboard
- Real-time cluster visualization
- Hash ring visualization
- Key browser/editor
- One-command full stack deployment

---

## Task Breakdown

### 5.1 Web Project Setup
- [ ] Initialize Next.js 14 project in `web/`
- [ ] Setup Tailwind CSS
- [ ] Setup shadcn/ui components
- [ ] Configure TypeScript
- [ ] Setup API client

### 5.2 Layout & Navigation
- [ ] Create app layout
- [ ] Sidebar navigation
- [ ] Header with connection status
- [ ] Dark/light mode toggle
- [ ] Responsive design

### 5.3 Dashboard Page
- [ ] Create `/dashboard` route
- [ ] Cluster health summary card
- [ ] Request rate chart (live)
- [ ] Latency chart (live)
- [ ] Quick stats (keys, nodes, uptime)

### 5.4 Cluster Topology Page
- [ ] Create `/cluster` route
- [ ] Node cards with status
- [ ] Connection lines between nodes
- [ ] Live health indicators
- [ ] Node details modal

### 5.5 Hash Ring Visualization
- [ ] Create `/ring` route
- [ ] Circular ring visualization (SVG/Canvas)
- [ ] Virtual nodes plotted on ring
- [ ] Color coding per physical node
- [ ] Key location preview
- [ ] Interactive hover effects

### 5.6 Key Browser
- [ ] Create `/keys` route
- [ ] Paginated key list
- [ ] Search/filter functionality
- [ ] Key details view
- [ ] Edit value modal
- [ ] Delete confirmation

### 5.7 Key Operations
- [ ] Create key form
- [ ] Edit key form
- [ ] Delete confirmation dialog
- [ ] Success/error toasts
- [ ] Keyboard shortcuts

### 5.8 Metrics Dashboard
- [ ] Create `/metrics` route
- [ ] Real-time charts (Chart.js/Recharts)
- [ ] Request rate graph
- [ ] Latency percentiles graph
- [ ] Storage usage pie chart
- [ ] Gossip activity graph

### 5.9 WebSocket Integration *(Advanced - Optional)*
- [ ] Setup WebSocket server in Go
- [ ] Real-time metrics streaming
- [ ] Cluster state updates
- [ ] Connection management
- [ ] Reconnection logic

### 5.10 API Documentation *(Advanced - Optional)*
- [ ] Create `/api-docs` route
- [ ] OpenAPI/Swagger integration
- [ ] Interactive API explorer
- [ ] Code examples

### 5.11 Docker & Deployment *(Optional)*
- [ ] Web Dockerfile
- [ ] Combined docker-compose.yml
- [ ] Nginx reverse proxy config
- [ ] Environment configuration
- [ ] README for web

---

## Key Files to Create

```
strangedb/
├── web/
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   ├── dashboard/
│   │   │   ├── cluster/
│   │   │   ├── ring/
│   │   │   ├── keys/
│   │   │   └── metrics/
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   ├── cluster-card.tsx
│   │   │   ├── hash-ring.tsx
│   │   │   ├── key-table.tsx
│   │   │   └── metrics-chart.tsx
│   │   └── lib/
│   │       ├── api.ts
│   │       └── websocket.ts
│   ├── package.json
│   ├── Dockerfile
│   └── README.md
├── deployments/
│   ├── docker-compose.full.yml
│   └── nginx.conf
└── docs/
    └── api.md
```

---

## Web Dashboard Preview

```
┌─────────────────────────────────────────────────────────────────────────┐
│  🔮 StrangeDB Dashboard                              ○ Connected  🌙    │
├───────────┬─────────────────────────────────────────────────────────────┤
│           │                                                             │
│ Dashboard │    Cluster Health                                           │
│           │    ┌─────────────────────────────────────────────┐          │
│ Cluster   │    │  ● Healthy    3/3 nodes online              │          │
│           │    │  ● Keys: 3,677   ● Uptime: 12h 34m          │          │
│ Ring      │    └─────────────────────────────────────────────┘          │
│           │                                                             │
│ Keys      │    Request Rate (last 5 min)                               │
│           │    ┌─────────────────────────────────────────────┐          │
│ Metrics   │    │     ╱╲    ╱╲                                │          │
│           │    │    ╱  ╲  ╱  ╲   ╱╲                          │          │
│ API Docs  │    │ ──╱    ╲╱    ╲─╱  ╲──                       │          │
│           │    └─────────────────────────────────────────────┘          │
│           │    1,234 req/s                                              │
│           │                                                             │
│           │    Latency (p99)                                            │
│           │    ┌─────────────────────────────────────────────┐          │
│           │    │ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░░░░░░░░░ │          │
│           │    └─────────────────────────────────────────────┘          │
│           │    4.2ms                                                    │
│           │                                                             │
└───────────┴─────────────────────────────────────────────────────────────┘
```

---

## Definition of Done

- [ ] Web dashboard loads without errors
- [ ] Cluster status displays correctly
- [ ] Hash ring visualization works
- [ ] Can browse/edit/delete keys
- [ ] Real-time metrics update
- [ ] Docker Compose starts full stack
- [ ] API documentation accessible
