# Phase 4.5: DevOps & Infrastructure

**Goal:** CI/CD pipelines, infrastructure as code, and deployment automation

**Duration:** ~1.5 weeks

**Prerequisites:** Phase 4 complete (or can be done in parallel)

---

## Objectives

By the end of this phase, you will have:
- GitHub Actions for CI/CD
- Automated releases with semantic versioning
- Docker image publishing
- Terraform for infrastructure
- ArgoCD for GitOps deployments

---

## Task Breakdown

### 4.5.1 GitHub Actions - CI Pipeline
- [ ] Create `.github/workflows/ci.yml`
- [ ] Run tests on every PR
- [ ] Run linting (golangci-lint)
- [ ] Build check for all platforms
- [ ] Code coverage reporting
- [ ] Cache Go modules for speed

### 4.5.2 GitHub Actions - Release Pipeline
- [ ] Create `.github/workflows/release.yml`
- [ ] Auto-tagging based on commit messages:
  - `[major]` or `breaking:` → v1.0.0 → v2.0.0
  - `[minor]` or `feat:` → v1.0.0 → v1.1.0
  - Default → v1.0.0 → v1.0.1
  - `[skip tag]` → no release
- [ ] Multi-platform binary builds (Linux, macOS, Windows)
- [ ] GitHub Release creation with release notes
- [ ] Changelog generation

### 4.5.3 Docker Image Publishing
- [ ] Build Docker images on release
- [ ] Push to Docker Hub (`yourusername/strangedb`)
- [ ] Push to GitHub Container Registry (ghcr.io)
- [ ] Tag with version and `latest`
- [ ] Multi-arch builds (amd64, arm64)

### 4.5.4 Terraform - Infrastructure as Code
- [ ] Create `infrastructure/terraform/` directory
- [ ] AWS/GCP/DigitalOcean provider setup
- [ ] VPC and networking
- [ ] Virtual machines for cluster nodes
- [ ] Load balancer configuration
- [ ] Security groups / firewall rules
- [ ] Variables for different environments (dev/staging/prod)

### 4.5.5 Kubernetes Manifests
- [ ] Create `infrastructure/k8s/` directory
- [ ] Namespace configuration
- [ ] StatefulSet for StrangeDB nodes
- [ ] Service (headless for peer discovery)
- [ ] ConfigMap for configuration
- [ ] Secret for sensitive data
- [ ] PersistentVolumeClaim for data
- [ ] Ingress for external access
- [ ] ServiceMonitor for Prometheus

### 4.5.6 ArgoCD - GitOps Deployment
- [ ] Create `infrastructure/argocd/` directory
- [ ] Application manifest
- [ ] ApplicationSet for multi-environment
- [ ] Sync policies (auto-sync, self-heal)
- [ ] Health checks
- [ ] Rollback configuration

### 4.5.7 Helm Chart (Optional)
- [ ] Create `charts/strangedb/` directory
- [ ] Chart.yaml metadata
- [ ] values.yaml with defaults
- [ ] Templates for all K8s resources
- [ ] README with usage instructions

---

## Key Files to Create

```
strangedb/
├── .github/
│   └── workflows/
│       ├── ci.yml              # CI for PRs
│       ├── release.yml         # Release automation
│       └── docker.yml          # Docker builds
│
├── infrastructure/
│   ├── terraform/
│   │   ├── main.tf
│   │   ├── variables.tf
│   │   ├── outputs.tf
│   │   ├── providers.tf
│   │   └── environments/
│   │       ├── dev.tfvars
│   │       ├── staging.tfvars
│   │       └── prod.tfvars
│   │
│   ├── k8s/
│   │   ├── namespace.yaml
│   │   ├── statefulset.yaml
│   │   ├── service.yaml
│   │   ├── configmap.yaml
│   │   ├── ingress.yaml
│   │   └── servicemonitor.yaml
│   │
│   ├── argocd/
│   │   ├── application.yaml
│   │   └── applicationset.yaml
│   │
│   └── docker-compose/
│       ├── docker-compose.yml
│       ├── docker-compose.dev.yml
│       └── docker-compose.prod.yml
│
└── charts/
    └── strangedb/
        ├── Chart.yaml
        ├── values.yaml
        └── templates/
```

---

## Definition of Done

- [ ] PRs trigger CI pipeline
- [ ] Merges to main create releases automatically
- [ ] Docker images published on release
- [ ] Terraform can provision infrastructure
- [ ] ArgoCD deploys from Git
- [ ] Documentation for all workflows
