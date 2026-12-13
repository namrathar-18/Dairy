# Helm without helm.exe (use when Windows Application Control blocks it)
Helm runs inside a Docker container, so Windows never has to run an unsigned .exe.

Lint and render (no cluster needed):
```powershell
cd C:\Users\namrp\Downloads\2547234-Dairy
docker run --rm -v "${PWD}:/apps" -w /apps alpine/helm:latest lint helm/dairy
docker run --rm -v "${PWD}:/apps" -w /apps alpine/helm:latest template dairy helm/dairy
```
Install / upgrade / rollback (minikube must be running, Lab 5):
```powershell
$ip = minikube ip
kubectl config view --flatten --minify | Out-File -Encoding ascii kubeconfig-helm.yaml
(Get-Content kubeconfig-helm.yaml) -replace 'server: https://127.0.0.1:\d+', "server: https://${ip}:8443" | Set-Content kubeconfig-helm.yaml
function helm { docker run --rm --network minikube -v "${PWD}:/apps" -w /apps -v "${PWD}\kubeconfig-helm.yaml:/root/.kube/config" alpine/helm:latest @args }

helm install dairy helm/dairy -n dairy-helm --create-namespace
helm list -n dairy-helm
helm upgrade dairy helm/dairy -n dairy-helm --set web.replicaCount=3 --set config.appName="Dairy Helm"
helm history dairy -n dairy-helm
helm rollback dairy 1 -n dairy-helm
```
The `function helm` only lasts for that PowerShell window. Delete `kubeconfig-helm.yaml` afterwards (it holds cluster keys; never commit it).
