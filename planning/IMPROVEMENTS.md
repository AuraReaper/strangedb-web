# StrangeDB Improvements Document

## 🔍 Codebase Review Summary

### ✅ Good
- Docker multi-stage build optimized
- docker-compose.yml properly configured
- CI/CD workflows (3 pipelines) well structured
- Code organization clean (internal/, cmd/, infrastructure/)
- Prometheus metrics already integrated

### ⚠️ Needs Improvement

---

## 1. Typos in Code

### `internal/telemetry/metrics.go`
```diff
- Name: "stragedb_request_duration_seconds"
+ Name: "strangedb_request_duration_seconds"

- Help: "Total number of keys strored"
+ Help: "Total number of keys stored"

- Help: "Total number of nodes i cluster"
+ Help: "Total number of nodes in cluster"
```

### `internal/config/config.go`
```diff
- flag.IntVar(&c.ReplicationN, "n", c.ReplicationN, "repliaction factor, N")
+ flag.IntVar(&c.ReplicationN, "n", c.ReplicationN, "replication factor, N")

- flag.StringVar(&seeds, "seeds", "", "comma seperated seed node urls")
+ flag.StringVar(&seeds, "seeds", "", "comma separated seed node URLs")
```

### `cmd/strangedb/main.go`
```diff
- fmt.Printf("Starting StrageDB node %s on port %d\n", cfg.NodeID, cfg.HTTPPort)
+ fmt.Printf("Starting StrangeDB node %s on port %d\n", cfg.NodeID, cfg.HTTPPort)
```

---

## 2. Environment Variable Inconsistency

**Current**: Mix of `NODE_ID`, `HTTP_PORT`, etc.
**Docker**: Uses `STRANGE_NODE_ID`, `STRANGE_HTTP_PORT`

**Fix**: Update `config/config.go` loadFromEnv() to use `STRANGE_` prefix:
```go
if v := os.Getenv("STRANGE_NODE_ID"); v != "" {
    c.NodeID = v
}
if v := os.Getenv("STRANGE_HTTP_PORT"); v != "" {
    if port, err := strconv.Atoi(v); err == nil {
        c.HTTPPort = port
    }
}
// ... same for all other env vars
```

---

## 3. Missing K8s Components

### Implementation Instructions

Create these files in `infrastructure/k8s/`:

#### `service.yaml` - Headless Service
```yaml
apiVersion: v1
kind: Service
metadata:
  name: strangedb
  labels:
    app: strangedb
spec:
  ports:
    - port: 9000
      name: http
    - port: 9001
      name: grpc
  clusterIP: None
  selector:
    app: strangedb
---
apiVersion: v1
kind: Service
metadata:
  name: strangedb-lb
spec:
  type: LoadBalancer
  ports:
    - port: 9000
      name: http
  selector:
    app: strangedb
```

#### `configmap.yaml` - Configuration
```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: strangedb-config
data:
  STRANGE_REPLICATION_N: "3"
  STRANGE_READ_QUORUM: "2"
  STRANGE_WRITE_QUORUM: "2"
  STRANGE_LOG_LEVEL: "info"
```

#### `servicemonitor.yaml` - Prometheus Scraping
```yaml
apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: strangedb
  labels:
    release: prometheus
spec:
  selector:
    matchLabels:
      app: strangedb
  endpoints:
    - port: http
      path: /metrics
      interval: 15s
```

---

## 4. Terraform AWS Implementation

Create `infrastructure/terraform/aws/main.tf`:

```hcl
terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

variable "region" { default = "us-east-1" }
variable "node_count" { default = 3 }

provider "aws" {
  region = var.region
}

# VPC
resource "aws_vpc" "main" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_hostnames = true
  tags = { Name = "strangedb-vpc" }
}

resource "aws_subnet" "public" {
  vpc_id                  = aws_vpc.main.id
  cidr_block              = "10.0.1.0/24"
  map_public_ip_on_launch = true
  tags = { Name = "strangedb-public" }
}

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }
}

resource "aws_route_table_association" "public" {
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.public.id
}

# Security Group
resource "aws_security_group" "strangedb" {
  name   = "strangedb-sg"
  vpc_id = aws_vpc.main.id

  ingress {
    from_port   = 9000
    to_port     = 9001
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# EC2 Instances
resource "aws_instance" "strangedb" {
  count                  = var.node_count
  ami                    = "ami-0c7217cdde317cfec" # Ubuntu 22.04
  instance_type          = "t3.small"
  subnet_id              = aws_subnet.public.id
  vpc_security_group_ids = [aws_security_group.strangedb.id]
  key_name               = var.key_name

  user_data = <<-EOF
    #!/bin/bash
    curl -fsSL https://get.docker.com | sh
    docker pull aurareaper/strangedb:latest
  EOF

  tags = {
    Name = "strangedb-node-${count.index + 1}"
  }
}

variable "key_name" {
  description = "SSH key pair name"
}

output "node_ips" {
  value = aws_instance.strangedb[*].public_ip
}
```

---

## 5. Observability Stack Implementation

Create `docker-compose.observability.yml`:

```yaml
version: '3.8'

services:
  prometheus:
    image: prom/prometheus:latest
    container_name: prometheus
    ports:
      - "9090:9090"
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus-data:/prometheus
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'
    networks:
      - strangedb-net

  grafana:
    image: grafana/grafana:latest
    container_name: grafana
    ports:
      - "3001:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
      - GF_USERS_ALLOW_SIGN_UP=false
    volumes:
      - grafana-data:/var/lib/grafana
      - ./grafana/provisioning:/etc/grafana/provisioning
    depends_on:
      - prometheus
    networks:
      - strangedb-net

networks:
  strangedb-net:
    external: true

volumes:
  prometheus-data:
  grafana-data:
```

Create `prometheus.yml`:

```yaml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'strangedb'
    static_configs:
      - targets:
        - 'strangedb-node1:9000'
        - 'strangedb-node2:9000'
        - 'strangedb-node3:9000'
```

### Run Observability Stack
```bash
# Create network if not exists
docker network create strangedb-net

# Start StrangeDB cluster
docker-compose up -d

# Start observability
docker-compose -f docker-compose.observability.yml up -d

# Access:
# - Prometheus: http://localhost:9090
# - Grafana: http://localhost:3001 (admin/admin)
```

---

## 6. README Update

Update `README.md` with:

1. Change "Phase 4 In Progress" to "Phase 5 Complete"
2. Remove base64 from curl example
3. Add Web Dashboard section
4. Add AI Roadmap section

### New sections to add:

```markdown
## 🌐 Web Dashboard

StrangeDB includes a beautiful web dashboard:
- Landing page with features overview
- Interactive documentation
- Cluster management UI
- Key-value browser with CRUD operations

Deploy on Vercel or run locally:
```bash
cd strangedb-web
npm install && npm run dev
```

## 🧠 AI Roadmap (Coming Soon)

- Natural Language Queries - "Get all users created today"
- Smart Log Analysis - AI-powered debugging assistant
- Query Prediction - Intelligent cache warming

## 📊 Performance

| Metric | Value |
|--------|-------|
| Writes/sec | TBD |
| Reads/sec | TBD |
| Avg Latency | TBD |

*Run benchmarks to populate actual metrics*
```

---

## 📋 Implementation Priority

| Priority | Item | Effort | Status |
|----------|------|--------|--------|
| 1 | Fix typos | 5 min | [ ] |
| 2 | Fix env var prefix | 10 min | [ ] |
| 3 | Add K8s manifests | 15 min | [ ] |
| 4 | Add AWS Terraform | 15 min | [ ] |
| 5 | Add observability stack | 20 min | [ ] |
| 6 | Update README | 15 min | [ ] |

---

## Next Steps

1. Fix typos and env vars
2. Add K8s and Terraform files
3. Add observability stack
4. Run regression tests
5. Update README with metrics
6. Release to GitHub
