# Pre-flight check (run before the labs)
Paste into PowerShell (do not save as .ps1: Windows may block scripts). Docker Desktop must be running.

```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
Remove-Item Function:\helm -ErrorAction SilentlyContinue      # make sure no old helm function is defined

function Check($name, [scriptblock]$test) {
  $global:LASTEXITCODE = 0
  try {
    $out = (& $test 2>&1 | Out-String).Trim()
    if ($LASTEXITCODE -ne 0) { Write-Host "[FAIL] $name" -ForegroundColor Red; Write-Host "       $(($out -split "`n" | Select-Object -First 2) -join ' ')" }
    else { Write-Host "[PASS] $name" -ForegroundColor Green }
  } catch { Write-Host "[FAIL] $name" -ForegroundColor Red; Write-Host "       $($_.Exception.Message)" }
}
Check "git" { git --version }
Check "node / npm" { node -v; npm -v }
Check "GitHub CLI logged in" { gh auth status }
Check "minikube.exe" { minikube version }
Check "kubectl.exe" { kubectl version --client }
Check "helm.exe (native)" { helm version --short }
Check "helm lint (native)" { helm lint helm/dairy }
Check "Docker engine" { docker info --format "{{.ServerVersion}}" }
Check "Docker Compose" { docker compose version }
Check "Docker socket mount (Trivy, Jenkins)" { docker run --rm -v /var/run/docker.sock:/var/run/docker.sock alpine:3.20 ls /var/run/docker.sock }
Check "Folder mount (Prometheus, Grafana)" { docker run --rm -v "${PWD}:/p" alpine:3.20 ls /p/monitoring/prometheus.yml }
Check "helm via Docker (fallback)" { docker run --rm -v "${PWD}:/apps" -w /apps alpine/helm:latest lint helm/dairy }
Check "Compose files valid" { docker compose -f docker-compose.yml -f docker-compose.monitoring.yml config -q }
Check "Backend image builds + unit tests pass" { docker build --target test -t dairy-api:preflight ./backend }
Check "GitHub reachable" { curl.exe -sf -o NUL https://github.com }
foreach ($p in 3000,3001,5001,8080,8081,8082,8085,8090,9090,9093) {
  $b = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue
  if ($b) { Write-Host "[BUSY] port $p (PID $($b[0].OwningProcess))" -ForegroundColor Yellow } else { Write-Host "[FREE] port $p" -ForegroundColor Green }
}
"Smart App Control state: " + (Get-ItemProperty "HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy" -EA SilentlyContinue).VerifiedAndReputablePolicyState + "  (0 = off)"
"Docker memory GB: " + [math]::Round([double](docker info --format "{{.MemTotal}}")/1GB,1) + "  (minikube needs 4+)"
docker rmi dairy-api:preflight 2>$null | Out-Null
```
