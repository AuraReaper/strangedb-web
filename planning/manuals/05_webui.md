# Phase 5: Web Dashboard

> 📋 **Task Checklist:** See [phase5_webui.md](../phases/phase5_webui.md) for the full breakdown

## 🎯 Overview
Build a Next.js web dashboard for StrangeDB monitoring and management.

---

## 5.1 Project Setup

```bash
npx create-next-app@latest web --typescript --tailwind --app
cd web && npm install lucide-react recharts
npx shadcn@latest init
```

## 5.2 API Client (`src/lib/api.ts`)

```typescript
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:9000';

export async function getClusterStatus() {
  return fetch(`${API}/api/v1/cluster/status`).then(r => r.json());
}

export async function getKey(key: string) {
  return fetch(`${API}/api/v1/kv/${key}`).then(r => r.json());
}

export async function setKey(key: string, value: string) {
  return fetch(`${API}/api/v1/kv`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, value: btoa(value) }),
  }).then(r => r.json());
}

export async function deleteKey(key: string) {
  return fetch(`${API}/api/v1/kv/${key}`, { method: 'DELETE' }).then(r => r.json());
}

export async function getHealth() {
  return fetch(`${API}/health`).then(r => r.json());
}
```

## 5.3 Dashboard Components

Create components for:
- **ClusterHealth** - Shows node status with real-time updates
- **HashRing** - SVG/Canvas visualization of the hash ring
- **KeyBrowser** - Search, view, edit, delete keys
- **MetricsChart** - Request rate and latency graphs using Recharts

## 5.4 Docker (`web/Dockerfile`)

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY . .
RUN npm ci && npm run build

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/.next/standalone ./
EXPOSE 3000
CMD ["node", "server.js"]
```

---

## 5.5 Wiring It All Together - Integration

> [!IMPORTANT]
> The web dashboard needs CORS enabled on the StrangeDB server to work correctly!

### Step 1: Add CORS Middleware to StrangeDB

Update `internal/transport/http/server.go`:

```go
import (
    "github.com/gofiber/fiber/v2/middleware/cors"
)

func NewServer(handler *Handler, port int) *Server {
    app := fiber.New(fiber.Config{
        AppName:      "StrangeDB",
        ErrorHandler: customErrorHandler,
    })

    app.Use(recover.New())
    app.Use(logger.New())
    
    // Add CORS for web dashboard
    app.Use(cors.New(cors.Config{
        AllowOrigins: "*",  // In production, set to your dashboard URL
        AllowMethods: "GET,POST,DELETE,OPTIONS",
        AllowHeaders: "Content-Type,Authorization",
    }))

    // ... rest of routes ...
}
```

### Step 2: Create Dashboard Page (`src/app/page.tsx`)

```typescript
'use client';

import { useEffect, useState } from 'react';
import { getClusterStatus, getHealth } from '@/lib/api';

interface ClusterStatus {
  node_id: string;
  members: { node_id: string; addr: string; status: string }[];
  total: number;
}

export default function Dashboard() {
  const [cluster, setCluster] = useState<ClusterStatus | null>(null);
  const [health, setHealth] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [clusterData, healthData] = await Promise.all([
          getClusterStatus(),
          getHealth(),
        ]);
        setCluster(clusterData);
        setHealth(healthData);
      } catch (e) {
        setError('Failed to connect to StrangeDB');
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 5000); // Refresh every 5s
    return () => clearInterval(interval);
  }, []);

  if (error) return <div className="p-8 text-red-500">{error}</div>;
  if (!cluster) return <div className="p-8">Loading...</div>;

  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold mb-6">StrangeDB Dashboard</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Health Status</h2>
          <p className="text-green-500 text-lg">
            ● {health?.status || 'unknown'}
          </p>
          <p className="text-gray-500">
            Uptime: {health?.uptime_seconds || 0}s
          </p>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Cluster Nodes</h2>
          <p className="text-2xl font-bold">{cluster.total}</p>
          <ul className="mt-2 space-y-1">
            {cluster.members.map((m, i) => (
              <li key={i} className="text-sm text-gray-600">
                {m.addr} - {m.status}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
```

### Step 3: Environment Configuration

Create `web/.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:9000
```

### Step 4: Run Dashboard

```bash
cd web
npm run dev
# Dashboard available at http://localhost:3000
```

---

## ⚠️ Common Integration Mistakes to Avoid

| Mistake | Symptom | Fix |
|---------|---------|-----|
| Missing CORS | Browser blocks API requests | Add CORS middleware to server |
| Wrong API URL | "Failed to fetch" errors | Check `NEXT_PUBLIC_API_URL` env var |
| StrangeDB not running | Connection refused | Start StrangeDB server first |
| Port conflict | Address already in use | Change Next.js port with `-p 3001` |

---

## ✅ Checklist
- [ ] CORS middleware added to StrangeDB server
- [ ] Dashboard loads correctly at http://localhost:3000
- [ ] Cluster status updates in real-time
- [ ] Key operations work (GET/SET/DELETE)
- [ ] Health status displays correctly
- [ ] Docker build succeeds
- [ ] Production env vars configured

---

**Next:** [Phase 6: AI Features](06_experience.md)

