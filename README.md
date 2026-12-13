# Dairy

A private diary web app (HTML, CSS, JavaScript + a small Node.js API) that is also the
project for DevOps Labs 1 to 8: Git, CI, Docker, Compose, Kubernetes, Helm, Jenkins, Prometheus/Grafana.

## Run it locally (no Docker)
```powershell
cd backend
npm install
npm test
npm start          # open http://localhost:3000
```

## Run it with Docker Compose
```powershell
docker compose up -d --build     # open http://localhost:8080
docker compose down
```

## Layout
| Path | Lab |
|------|-----|
| `frontend/`, `backend/` | the application |
| `CHANGELOG.md` | Lab 1 (branching and merge-conflict demo) |
| `.github/workflows/ci.yml` | Lab 2 |
| `backend/Dockerfile`, `frontend/Dockerfile` | Lab 3 |
| `docker-compose.yml` | Lab 4 |
| `k8s/` | Lab 5 and Lab 6 (Jobs, CronJobs, ConfigMap, Secret) |
| `helm/dairy/` | Lab 6 (Helm) |
| `Jenkinsfile`, `jenkins/`, `.github/workflows/cd.yml` | Lab 7 |
| `docker-compose.monitoring.yml`, `monitoring/` | Lab 8 |

Start with [docs/PREFLIGHT.md](docs/PREFLIGHT.md), then follow [docs/LABS.md](docs/LABS.md) (Windows blocks helm.exe? see [docs/HELM-DOCKER.md](docs/HELM-DOCKER.md))
