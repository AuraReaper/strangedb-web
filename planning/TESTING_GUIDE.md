# StrangeDB Regression Testing Guide

## Overview

This guide helps you run performance benchmarks on StrangeDB to collect metrics for the README and web dashboard.

---

## Prerequisites

### Install Benchmarking Tools

**Option 1: hey (Recommended - Easy to use)**
```bash
# macOS
brew install hey

# Linux
go install github.com/rakyll/hey@latest
```

**Option 2: wrk (More advanced)**
```bash
# macOS
brew install wrk

# Linux
sudo apt-get install wrk
```

---

## Step 1: Start the Cluster

### Option A: Using CLI (Easiest)
```bash
cd StrangeDB
./build/strange-cli
```
This starts a 3-node cluster automatically.

### Option B: Using Docker Compose
```bash
docker-compose up -d
```

### Option C: Manual (3 terminals)
```bash
# Terminal 1
./build/strangedb --node-id node1 --http-port 9000 --grpc-port 9010

# Terminal 2  
./build/strangedb --node-id node2 --http-port 9001 --grpc-port 9011 --seeds localhost:9010

# Terminal 3
./build/strangedb --node-id node3 --http-port 9002 --grpc-port 9012 --seeds localhost:9010
```

---

## Step 2: Verify Cluster Health

```bash
# Check all nodes are up
curl http://localhost:9000/health
curl http://localhost:9001/health
curl http://localhost:9002/health

# Check cluster status
curl http://localhost:9000/api/v1/cluster/status
```

---

## Step 3: Run Benchmarks

### Write Benchmark (SET operations)

Using **hey**:
```bash
# 10,000 requests, 100 concurrent connections
hey -n 10000 -c 100 -m POST \
  -H "Content-Type: application/json" \
  -d '{"key": "bench:test", "value": "benchmark-value"}' \
  http://localhost:9000/api/v1/kv
```

Using **wrk** (create script first):
```bash
# Create wrk script
cat > write_test.lua << 'EOF'
wrk.method = "POST"
wrk.headers["Content-Type"] = "application/json"
counter = 0
request = function()
  counter = counter + 1
  return wrk.format(nil, nil, nil, '{"key": "bench:' .. counter .. '", "value": "test-value"}')
end
EOF

# Run benchmark
wrk -t4 -c100 -d30s -s write_test.lua http://localhost:9000/api/v1/kv
```

### Read Benchmark (GET operations)

First, create some test keys:
```bash
for i in {1..1000}; do
  curl -s -X POST http://localhost:9000/api/v1/kv \
    -H "Content-Type: application/json" \
    -d "{\"key\": \"test:$i\", \"value\": \"value-$i\"}" > /dev/null
done
echo "Created 1000 test keys"
```

Then benchmark reads:
```bash
# Using hey
hey -n 10000 -c 100 http://localhost:9000/api/v1/kv/test:500
```

### Mixed Workload

```bash
# 70% reads, 30% writes (approximate)
# Run read benchmark (7000 requests)
hey -n 7000 -c 50 http://localhost:9000/api/v1/kv/test:100 &

# Run write benchmark (3000 requests)
hey -n 3000 -c 50 -m POST \
  -H "Content-Type: application/json" \
  -d '{"key": "mixed:test", "value": "value"}' \
  http://localhost:9000/api/v1/kv &

wait
```

---

## Step 4: Collect Results

### hey Output Format

```
Summary:
  Total:        5.2341 secs
  Slowest:      0.2341 secs
  Fastest:      0.0012 secs
  Average:      0.0521 secs
  Requests/sec: 1911.2341

Latency distribution:
  10% in 0.0234 secs
  25% in 0.0341 secs
  50% in 0.0456 secs   <-- Report this as "Avg Latency"
  75% in 0.0621 secs
  90% in 0.0823 secs
  99% in 0.1234 secs
```

**Key Metrics to Record:**
| Metric | Value to Note |
|--------|---------------|
| Writes/sec | `Requests/sec` from write test |
| Reads/sec | `Requests/sec` from read test |
| Avg Latency | `50%` percentile value |
| P99 Latency | `99%` percentile value |

---

## Step 5: Monitor with Prometheus

### Start Observability Stack
```bash
docker network create strangedb-net 2>/dev/null || true
docker-compose -f docker-compose.observability.yml up -d
```

### Access Dashboards
- **Prometheus**: http://localhost:9090
- **Grafana**: http://localhost:3001 (admin/admin)

### Useful Prometheus Queries

```promql
# Request rate
rate(strangedb_requests_total[1m])

# Request latency (p99)
histogram_quantile(0.99, rate(strangedb_request_duration_seconds_bucket[5m]))

# Total keys
strangedb_keys_total

# Node count
strangedb_nodes_total
```

---

## Step 6: Report Results

After running benchmarks, share these numbers:

```
## Performance Results

| Metric | Value |
|--------|-------|
| Writes/sec | XXX |
| Reads/sec | XXX |
| Avg Latency (p50) | XXX ms |
| P99 Latency | XXX ms |
| Test Duration | 30s |
| Concurrency | 100 |
| Cluster Size | 3 nodes |
```

I will update these in:
1. README.md Performance section
2. Web landing page benchmark section
3. Documentation

---

## Troubleshooting

**"Connection refused"**
- Check if nodes are running: `ps aux | grep strangedb`

**Low throughput**
- Increase concurrency: `-c 200`
- Check for resource limits

**High latency**
- Normal for quorum writes (W=2)
- Consider single-node mode for comparison
