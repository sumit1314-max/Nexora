# Observability (self-hosted OSS)

Grafana + Prometheus + Loki + Tempo, replacing Grafana Cloud (deviation D5).

## Run
```bash
docker compose -f infrastructure/observability/docker-compose.yml up -d
```
- Grafana: http://localhost:3001 (admin/admin — change on first login)
- Prometheus: http://localhost:9090
- Loki: http://localhost:3100
- Tempo (OTLP intake): http://localhost:4318

## What each tracks (per execution prompt 6.7)
| Signal | Tool | Source |
|---|---|---|
| API latency, request rate, errors | Prometheus | `services/api` `/metrics` (prom-client) |
| AI inference timing, cost/user | Prometheus | `ai-orchestrator` `/metrics` |
| DB read/write latency | Prometheus | API custom metrics around Firestore calls |
| Logs (PII-redacted) | Loki | structured JSON logs from services |
| Traces (capture→STT→extraction→recall) | Tempo | OTel exporters → OTLP :4318 |
| Crash/error tracking | Loki + Sentry (optional) | service error handlers |

## Datasources
Auto-provisioned from `grafana/datasources.yml`. Dashboards are added under `grafana/dashboards/` (next milestone).

## Notes
- 7-day retention for logs/traces at MVP (configurable in `loki-config.yml` / `tempo-config.yml`).
- Services send traces to `OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318`.
- `host.docker.internal` is used so containers can scrape host-run services on Windows/Mac.
