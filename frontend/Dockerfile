# Lab 3: tiny static-site image, runs as a non-root user on port 8080
FROM nginxinc/nginx-unprivileged:1.27-alpine
# defaults match docker-compose; Kubernetes overrides them through a ConfigMap
ENV API_HOST=api API_PORT=3000
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY index.html style.css app.js /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
