# StrangeDB Distributed Testing Guide

## Overview

This guide covers:
1. **Local Docker Testing** - 3-node cluster with Prometheus/Grafana
2. **Distributed Testing** - Nodes on different AWS VMs

---

## Part 1: Local Docker Testing

### Step 1: Build Docker Image

```bash
cd StrangeDB
docker build -t strangedb:latest .
```

### Step 2: Start the Cluster

```bash
# Start 3-node cluster
docker-compose up -d

# Wait for health checks (about 30 seconds)
docker-compose ps

# Verify all nodes are healthy
curl http://localhost:9000/health   # Node 1
curl http://localhost:9010/health   # Node 2
curl http://localhost:9020/health   # Node 3
```

### Step 3: Start Prometheus + Grafana

```bash
# Start observability stack (uses same network as cluster)
docker-compose -f docker-compose.observability.yml up -d

# Verify
docker ps
```

**Access:**
- Prometheus: http://localhost:9090
- Grafana: http://localhost:3001 (admin/admin)

### Step 4: Configure Grafana

1. Open http://localhost:3001
2. Login: admin/admin
3. Go to: Connections → Data Sources → Add data source
4. Select: Prometheus
5. URL: `http://prometheus:9090`
6. Click: Save & Test

### Step 5: Create Grafana Dashboard

1. Go to: Dashboards → New → New Dashboard
2. Add visualization
3. Use these queries:

**Request Rate:**
```promql
sum(rate(strangedb_requests_total[1m])) by (operation)
```

**Latency (P99):**
```promql
histogram_quantile(0.99, sum(rate(strangedb_request_duration_seconds_bucket[5m])) by (le))
```

**Total Keys:**
```promql
strangedb_keys_total
```

**Node Count:**
```promql
strangedb_nodes_total
```

### Step 6: Run Load Test

```bash
# Install hey if not installed
brew install hey

# Write test (10,000 requests, 100 concurrent)
hey -n 10000 -c 100 -m POST \
  -H "Content-Type: application/json" \
  -d '{"key": "bench:test", "value": "benchmark-value"}' \
  http://localhost:9000/api/v1/kv

# Read test
for i in {1..100}; do
  curl -s -X POST http://localhost:9000/api/v1/kv \
    -H "Content-Type: application/json" \
    -d "{\"key\": \"test:$i\", \"value\": \"value-$i\"}" > /dev/null
done

hey -n 10000 -c 100 http://localhost:9000/api/v1/kv/test:50
```

### Step 7: View Results in Grafana

Watch the dashboard while running tests. Take screenshots for documentation.

### Cleanup

```bash
docker-compose down
docker-compose -f docker-compose.observability.yml down
docker volume prune -f
```

---

## Part 2: Distributed Testing (AWS VMs)

### Prerequisites

- AWS account with EC2 access
- SSH key pair created in AWS
- Terraform installed (`brew install terraform`)

### Step 1: Deploy Infrastructure

```bash
cd infrastructure/terraform/aws

# Initialize
terraform init

# Preview
terraform plan -var="key_name=your-ssh-key-name"

# Apply (creates 3 EC2 instances)
terraform apply -var="key_name=your-ssh-key-name"
```

Note the output IPs:
```
node_ips = [
  "54.123.45.67",
  "54.234.56.78",
  "54.345.67.89"
]
```

### Step 2: SSH into Each Node

```bash
# Node 1
ssh -i ~/.ssh/your-key.pem ubuntu@54.123.45.67

# Node 2
ssh -i ~/.ssh/your-key.pem ubuntu@54.234.56.78

# Node 3
ssh -i ~/.ssh/your-key.pem ubuntu@54.345.67.89
```

### Step 3: Start StrangeDB on Each Node

**On Node 1 (Seed Node):**
```bash
docker run -d --name strangedb \
  -p 9000:9000 -p 9001:9001 \
  -e NODE_ID=node-1 \
  -e HTTP_PORT=9000 \
  -e GRPC_PORT=9001 \
  aurareaper/strangedb:latest
```

**On Node 2:**
```bash
docker run -d --name strangedb \
  -p 9000:9000 -p 9001:9001 \
  -e NODE_ID=node-2 \
  -e HTTP_PORT=9000 \
  -e GRPC_PORT=9001 \
  -e SEEDS=54.123.45.67:9001 \
  aurareaper/strangedb:latest
```

**On Node 3:**
```bash
docker run -d --name strangedb \
  -p 9000:9000 -p 9001:9001 \
  -e NODE_ID=node-3 \
  -e HTTP_PORT=9000 \
  -e GRPC_PORT=9001 \
  -e SEEDS=54.123.45.67:9001 \
  aurareaper/strangedb:latest
```

### Step 4: Verify Cluster

```bash
# From your local machine
curl http://54.123.45.67:9000/health
curl http://54.234.56.78:9000/health
curl http://54.345.67.89:9000/health

curl http://54.123.45.67:9000/api/v1/cluster/status
```

### Step 5: Run Distributed Benchmark

```bash
# Write to Node 1
hey -n 10000 -c 100 -m POST \
  -H "Content-Type: application/json" \
  -d '{"key": "dist:test", "value": "distributed-value"}' \
  http://54.123.45.67:9000/api/v1/kv

# Read from Node 2 (tests replication)
hey -n 10000 -c 100 http://54.234.56.78:9000/api/v1/kv/dist:test

# Verify data on Node 3
curl http://54.345.67.89:9000/api/v1/kv/dist:test
```

### Step 6: Setup Prometheus on One Node (Optional)

SSH into Node 1 and run:

```bash
# Create prometheus config
cat > prometheus.yml << 'EOF'
global:
  scrape_interval: 15s
scrape_configs:
  - job_name: 'strangedb'
    static_configs:
      - targets:
        - '54.123.45.67:9000'
        - '54.234.56.78:9000'
        - '54.345.67.89:9000'
EOF

# Run Prometheus
docker run -d --name prometheus \
  -p 9090:9090 \
  -v $(pwd)/prometheus.yml:/etc/prometheus/prometheus.yml \
  prom/prometheus

# Run Grafana
docker run -d --name grafana \
  -p 3001:3000 \
  -e GF_SECURITY_ADMIN_PASSWORD=admin \
  grafana/grafana
```

Access: http://54.123.45.67:9090 (Prometheus), http://54.123.45.67:3001 (Grafana)

### Step 7: Record Results

Run your benchmarks and record:

| Metric | Local Docker | Distributed AWS |
|--------|--------------|-----------------|
| Writes/sec | | |
| Reads/sec | | |
| Avg Latency | | |
| P99 Latency | | |

### Step 8: Cleanup AWS

```bash
cd infrastructure/terraform/aws
terraform destroy -var="key_name=your-ssh-key-name"
```

---

## Troubleshooting

### Docker Issues

**"Cannot connect to Docker daemon"**
```bash
# macOS
open -a Docker
# Wait for Docker Desktop to start
```

**"Network strangedb-net not found"**
```bash
docker network create strangedb-net
```

**Port already in use**
```bash
# Find and kill process
lsof -i :9000
kill -9 <PID>
```

### AWS Issues

**"Permission denied"**
```bash
chmod 400 ~/.ssh/your-key.pem
```

**"Node can't join cluster"**
- Check security group allows ports 9000, 9001
- Verify seed node IP is correct
- Check Docker is running: `docker ps`

---

## Next Steps

After running benchmarks, share the results and I'll update:
1. README.md Performance table
2. Web landing page benchmarks
3. Documentation
