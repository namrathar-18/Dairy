# Dairy - Lab walkthrough (Labs 1 to 8)

All commands are for **Windows PowerShell**. Project folder: `C:\Users\namrp\Downloads\2547234-Dairy`  (**every command runs from this folder** unless a step says `cd` elsewhere - never from `backend\`)
Docker Hub user: `namrathar18`. Start with `docs/PREFLIGHT.md`, and if Windows blocks `helm.exe` use `docs/HELM-DOCKER.md`.
Take a screenshot (Win + Shift + S) at every step marked **SS**. Keep the full terminal prompt visible in each one.

## Prerequisites (check once)
```powershell
git --version
node -v
docker version
docker compose version
minikube version
kubectl version --client
helm version
```
SS-0: this output, showing every tool installed.

## Lab 0: Run the app locally
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy\backend
npm install
npm test
npm start
```
Open http://localhost:3000, add two entries. SS: browser with the app + terminal with `npm test` passing. Stop with Ctrl + C.

---

## Lab 1: Git, branching, merges, conflicts, pull requests
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
```
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
git config --global user.name "Namratha R"
git config --global user.email "namrp.18@gmail.com"
git config --global init.defaultBranch main
git config --list --show-origin
```
SS-1: git config output.

```powershell
git init
git add .
git status
git commit -m "chore: initial commit of Dairy application"
git branch -M main
git remote add origin https://github.com/namrathar-18/Dairy.git
git remote -v
git push -u origin main
```
SS-2: `git status` before commit, the commit, and the successful push. SS-3: repo on GitHub.

Branching strategy (main = stable, develop = integration, feature/* = work):
```powershell
git switch -c develop
git push -u origin develop
git switch -c feature/mood-filter
Add-Content CHANGELOG.md "- Added mood filter"
git add CHANGELOG.md
git commit -m "feat: add mood filter note"
git push -u origin feature/mood-filter

git switch develop
git switch -c feature/export
Add-Content CHANGELOG.md "- Added JSON export"
git add CHANGELOG.md
git commit -m "feat: add export note"
git push -u origin feature/export
git branch -a
```
SS-4: `git branch -a`.

Merge (no conflict), then force a conflict:
```powershell
git switch develop
git merge --no-ff feature/mood-filter -m "merge: feature/mood-filter into develop"
git merge feature/export
```
The second merge stops with `CONFLICT (content): Merge conflict in CHANGELOG.md`. SS-5: the conflict message and `git status`.

Resolve it:
```powershell
code CHANGELOG.md
```
Delete the `<<<<<<<`, `=======`, `>>>>>>>` lines and keep both bullet lines, save, then:
```powershell
git add CHANGELOG.md
git commit -m "merge: resolve CHANGELOG conflict (keep both entries)"
git log --oneline --graph --all
git push origin develop
```
SS-6: file in VS Code with conflict markers (before fixing). SS-7: `git log --oneline --graph --all`.

Pull request (GitHub CLI, or do it in the browser):
```powershell
gh auth login
gh pr create --base main --head develop --title "Release 1.0: mood filter and export" --body "Merges develop into main"
gh pr list
gh pr merge --merge
git switch main
git pull
git tag -a v1.0.0 -m "Dairy 1.0.0"
git push origin v1.0.0
```
SS-8: the open PR page (Files changed tab). SS-9: merged PR. SS-10: Tags / Releases page.

---

## Lab 2: CI workflow with GitHub Actions
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
```
The workflow is already in `.github/workflows/ci.yml` and ran when you pushed. View it:
```powershell
Get-Content .github\workflows\ci.yml
```
SS-11: GitHub > Actions tab, the green run of "CI", then click into it and show the jobs (Lint and unit tests, Build images...).

Trigger it with a new commit:
```powershell
git switch -c feature/ci-demo
Add-Content README.md "`nCI demo commit"
git add README.md
git commit -m "docs: trigger CI"
git push -u origin feature/ci-demo
gh run list --limit 3
gh run watch
```
SS-12: `gh run watch` output. 

Show a failing build and the fix:
```powershell
(Get-Content backend\server.test.js) -replace "assert.equal\(res.status, 200\)", "assert.equal(res.status, 500)" | Set-Content backend\server.test.js
git commit -am "test: break on purpose"
git push
gh run list --limit 2
```
SS-13: red failed run. Then fix it:
```powershell
git revert HEAD --no-edit
git push
gh run list --limit 2
```
SS-14: green run again.

---

## Lab 3: Build, optimise, tag, push, scan images
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
```
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
git switch main
docker build -t dairy-api:1.0.0 ./backend
docker build -t dairy-web:1.0.0 ./frontend
docker build -f backend/Dockerfile.naive -t dairy-api:naive ./backend
docker images --filter "reference=dairy-*"
```
SS-15: build output; SS-16: `docker images` showing the optimised image (small) vs `naive` (large).

```powershell
docker history dairy-api:1.0.0
docker image inspect dairy-api:1.0.0 --format "User={{.Config.User}} Size={{.Size}}"
docker run --rm dairy-api:1.0.0 whoami
```
SS-17: history + non-root user (`node`).

OCI-compliant image export:
```powershell
docker buildx build --output type=oci,dest=dairy-api-oci.tar -t dairy-api:oci ./backend
tar -tf dairy-api-oci.tar
```
SS-18: listing shows `oci-layout`, `index.json`, `blobs/`.

Vulnerability scan with Trivy:
```powershell
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest image --severity HIGH,CRITICAL dairy-api:1.0.0
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest image --severity HIGH,CRITICAL dairy-api:naive
```
SS-19: both scan summaries (naive has far more findings).

Tag and push (replace `namrathar18` with your Docker Hub username):
```powershell
docker login
docker tag dairy-api:1.0.0 namrathar18/dairy-api:1.0.0
docker tag dairy-api:1.0.0 namrathar18/dairy-api:latest
docker tag dairy-web:1.0.0 namrathar18/dairy-web:1.0.0
docker push namrathar18/dairy-api:1.0.0
docker push namrathar18/dairy-api:latest
docker push namrathar18/dairy-web:1.0.0
```
SS-20: push output. SS-21: Docker Hub repository page.

---

## Lab 4: Docker Compose, networking, storage
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
```
```powershell
docker compose config
docker compose up -d --build
docker compose ps
docker compose logs --tail 20
```
SS-22: `docker compose ps` showing both services `healthy`. SS-23: browser at http://localhost:8080.

Networking:
```powershell
docker network ls
docker network inspect dairy_dairy-net
docker compose exec web wget -qO- http://api:3000/health
docker compose exec web nslookup api
```
SS-24: network inspect (both containers listed) and the `wget` result proving web reaches api by service name.

Storage (persistence test):
```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/entries -ContentType "application/json" -Body '{"title":"Persist test","content":"Does this survive a restart?","mood":"happy"}'
docker volume ls
docker volume inspect dairy_dairy-data
docker compose down
docker compose up -d
Invoke-RestMethod http://localhost:8080/api/entries
```
SS-25: volume inspect. SS-26: the entry still exists after `down` + `up`.

Show the volume is what keeps the data:
```powershell
docker compose down -v
docker compose up -d
Invoke-RestMethod http://localhost:8080/api/entries
```
SS-27: empty list (volume was deleted). Finish with `docker compose down`.

---

## Lab 5: Kubernetes - Deployments, Services, scaling, rolling updates
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
```
```powershell
minikube start --driver=docker
kubectl get nodes
minikube image load dairy-api:1.0.0
minikube image load dairy-web:1.0.0
minikube image ls | findstr dairy
```
SS-28: node Ready + images loaded.

```powershell
kubectl apply -f k8s/
kubectl get all -n dairy
kubectl get pvc -n dairy
kubectl rollout status deployment/dairy-api -n dairy
kubectl rollout status deployment/dairy-web -n dairy
```
SS-29: `kubectl get all -n dairy` (pods Running, 2 web replicas). Open the app:
```powershell
kubectl port-forward svc/dairy-web 8085:80 -n dairy
```
Browse to http://localhost:8085 (keep that window open; use a new terminal for the rest). SS-30: app running from Kubernetes.

Scaling:
```powershell
kubectl scale deployment dairy-web --replicas=4 -n dairy
kubectl get pods -n dairy -l tier=web
kubectl scale deployment dairy-web --replicas=2 -n dairy
```
SS-31: 4 pods. Autoscaling (optional):
```powershell
minikube addons enable metrics-server
kubectl apply -f k8s/optional/hpa.yaml
kubectl get hpa -n dairy
kubectl run load --rm -it --image=busybox:1.36 -n dairy --restart=Never -- /bin/sh -c "while true; do wget -q -O- http://dairy-web/ >/dev/null; done"
```
In another terminal: `kubectl get hpa -n dairy -w`. SS-32: HPA TARGETS rising and replicas increasing. Stop the load with Ctrl + C.

Rolling update and rollback:
```powershell
docker tag dairy-web:1.0.0 dairy-web:1.1.0
minikube image load dairy-web:1.1.0
kubectl set image deployment/dairy-web web=dairy-web:1.1.0 -n dairy
kubectl rollout status deployment/dairy-web -n dairy
kubectl rollout history deployment/dairy-web -n dairy
kubectl rollout undo deployment/dairy-web -n dairy
kubectl get pods -n dairy
```
SS-33: rollout status. SS-34: history + undo. 

---

## Lab 6: Jobs, CronJobs, ConfigMaps, Secrets, Helm
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
```
Create a diary entry in the app first (so the backup has data), then:
```powershell
kubectl apply -f k8s/jobs/backup-job.yaml
kubectl get jobs -n dairy
kubectl logs job/dairy-backup -n dairy
kubectl apply -f k8s/jobs/stats-cronjob.yaml
kubectl get cronjob -n dairy
Start-Sleep 130
kubectl get jobs -n dairy
kubectl logs -n dairy -l job-name --tail=3
```
SS-35: Job completed + backup log. SS-36: CronJob and its automatically created Jobs; SS-37: CronJob log showing the stats JSON.

ConfigMap and Secret:
```powershell
kubectl get configmap dairy-config -n dairy -o yaml
kubectl get secret dairy-secret -n dairy -o yaml
[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String((kubectl get secret dairy-secret -n dairy -o jsonpath="{.data.ADMIN_TOKEN}")))
kubectl exec deploy/dairy-api -n dairy -- printenv ADMIN_TOKEN APP_NAME
kubectl exec deploy/dairy-api -n dairy -- wget -qO- --header "x-admin-token: k8s-admin-token-123" http://127.0.0.1:3000/api/admin/info
```
SS-38: ConfigMap + Secret (base64 values) and the decoded value. SS-39: env inside the pod and the admin endpoint answering.

Change config and roll it out:
```powershell
kubectl patch configmap dairy-config -n dairy --type merge -p '{"data":{"APP_NAME":"Dairy v2"}}'
kubectl rollout restart deployment/dairy-api -n dairy
kubectl rollout status deployment/dairy-api -n dairy
kubectl exec deploy/dairy-api -n dairy -- printenv APP_NAME
```
SS-40: new value.

Helm (use a separate namespace; remove the raw manifests first so names do not clash):
```powershell
kubectl delete -f k8s/jobs/ --ignore-not-found
kubectl delete namespace dairy
helm lint helm/dairy
helm template dairy helm/dairy | more
helm install dairy helm/dairy -n dairy-helm --create-namespace
helm list -n dairy-helm
kubectl get all -n dairy-helm
```
SS-41: `helm lint` + `helm install` output. SS-42: `helm list` and `kubectl get all`.

```powershell
helm upgrade dairy helm/dairy -n dairy-helm --set web.replicaCount=3 --set config.appName="Dairy Helm"
helm history dairy -n dairy-helm
kubectl get pods -n dairy-helm
helm rollback dairy 1 -n dairy-helm
helm history dairy -n dairy-helm
kubectl port-forward svc/dairy-web 8090:80 -n dairy-helm
```
SS-43: upgrade + 3 pods. SS-44: history after rollback. SS-45: app at http://localhost:8090.
Clean up: `helm uninstall dairy -n dairy-helm` then `minikube stop`.

---

## Lab 7: CI/CD with Jenkins and GitHub Actions
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
```
### Jenkins
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy\jenkins
docker compose -f docker-compose.jenkins.yml up -d --build
docker compose -f docker-compose.jenkins.yml exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```
Open http://localhost:8081, paste the password, choose "Install suggested plugins", create an admin user. SS-46: Jenkins dashboard.

Create the pipeline in the UI: **New Item** > name `dairy-pipeline` > **Pipeline** > Definition: *Pipeline script from SCM* > SCM: Git > Repository URL `https://github.com/namrathar-18/Dairy.git` > Branch `*/main` > Script Path `Jenkinsfile` > Save > **Build Now**. SS-47: the job configuration. SS-48: Stage View (all stages green). SS-49: Console Output ending with `Finished: SUCCESS`.

Verify the deployed app (runs on port 8082, separate from your other runs):
```powershell
docker compose -p dairy-jenkins ps
Invoke-RestMethod http://localhost:8082/api/health
```
SS-50: output + browser at http://localhost:8082. Trigger a second build by pushing a commit (the pipeline polls every ~2 minutes), SS-51: build #2 in history. Cleanup: `docker compose -p dairy-jenkins down`.

### GitHub Actions CD
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
git switch main
Add-Content CHANGELOG.md "- CD pipeline verified"
git add .
git commit -m "ci: trigger CD workflow"
git push
gh run list --workflow cd.yml --limit 3
gh run watch
```
SS-52: Actions > "CD" run showing jobs test > build-and-push > deploy. SS-53: GitHub profile > Packages showing `dairy-api` and `dairy-web` images in GHCR.

---

## Lab 8: Prometheus, Alertmanager, Grafana
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
```
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
docker compose down
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml ps
curl.exe -s http://localhost:3000/metrics | findstr dairy_http_requests_total
```
SS-54: all 6 containers up. SS-55: raw `/metrics` output.

Generate traffic:
```powershell
1..60 | ForEach-Object { Invoke-RestMethod http://localhost:8080/api/entries | Out-Null; Invoke-RestMethod http://localhost:8080/api/stats | Out-Null }
```
Prometheus (http://localhost:9090): Status > Targets (SS-56: `dairy-api` UP). Graph tab, run these queries (SS-57, SS-58):
```
up{job="dairy-api"}
sum(rate(dairy_http_requests_total[1m])) by (route)
histogram_quantile(0.95, sum(rate(dairy_http_request_duration_seconds_bucket[1m])) by (le))
```
Alerts page: SS-59 (3 rules, all Inactive/green).

Grafana (http://localhost:3001, user `admin`, password `admin`): Dashboards > Dairy > **Dairy API Overview**. SS-60: dashboard with live panels (keep the traffic loop running while you capture it).

Fire the alert:
```powershell
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml stop api
Start-Sleep 40
```
SS-61: Prometheus Alerts page, `DairyApiDown` **Firing**. SS-62: Alertmanager http://localhost:9093 showing the alert. SS-63: webhook log of the notification:
```powershell
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml logs webhook --tail 30
```
SS-64: Grafana dashboard with API status DOWN.

Resolve it:
```powershell
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml start api
Start-Sleep 30
```
SS-65: alert back to Inactive / resolved message in the webhook logs.

Bonus, error-rate alert (sustained 5xx for about a minute):
```powershell
1..120 | ForEach-Object { try { Invoke-RestMethod http://localhost:3000/api/debug/fail } catch {}; Start-Sleep -Milliseconds 500 }
```
SS-66: `DairyHighErrorRate` firing.

Cleanup: `docker compose -f docker-compose.yml -f docker-compose.monitoring.yml down`
