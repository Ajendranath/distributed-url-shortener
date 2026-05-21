 # URL Shortener — Production-Grade

High-throughput URL shortener with Redis caching, Token-Bucket rate limiting,
Kafka-driven analytics, and WebSocket dashboards. 

## Quick start

```bash
cp .env.example .env
docker compose up --build
```

Services:
- API: http://localhost:3000  (replicas: 2)
- Mongo: 27017, Redis: 6379, Kafka: 9092

## Endpoints

| Method | Path                                  | Notes                         |
|--------|---------------------------------------|-------------------------------|
| POST   | /auth/register                        | { email, password }           |
| POST   | /auth/login                           | returns JWT                   |
| POST   | /api/shorten                          | { longUrl, customAlias?, ttlDays? } |
| GET    | /api/urls                             | requires JWT                  |
| GET    | /:shortId                             | 302 redirect                  |
| GET    | /api/analytics/:shortId               | aggregate stats               |
| GET    | /api/analytics/:shortId/clicks        | recent raw clicks (auth)      |
| WS     | /ws?shortId=abc123                    | live click stream             |

## Architecture

```
Client ──▶ LB ──▶ Express API (stateless, N replicas)
                     │
        ┌────────────┼────────────────┐
        ▼            ▼                ▼
     Redis      MongoDB           Kafka (url-clicks, 6 partitions)
   (cache +                          │
    pub/sub +                        ▼
    rate limit)                Analytics Consumer (group: analytics-workers)
                                     │
                                     ├─▶ MongoDB (clicks, aggregates)
                                     └─▶ Redis PUBLISH analytics:{shortId}
                                              │
                                              ▼
                                       WS Gateway (any node)
                                              ▼
                                       Dashboard clients
```

## Load testing

```bash
k6 run -e BASE_URL=http://localhost:3000 -e SHORT_ID=abc1234 load-tests/redirect.js
```

Targets: 1200 RPS, P95 < 50ms, error rate < 1%.

## Scaling

- **API**: stateless — scale horizontally behind nginx/ALB
- **Kafka**: partition by `shortId` (6 partitions default; raise to 24+ in prod)
- **Redis**: cluster mode for multi-master + sharding hot keys
- **Mongo**: replica set; shard on `shortId` once writes exceed single-primary
- **CDN**: front the redirect path with a CDN that respects 302 + small TTL

## Folder layout

```
src/
  config/      env, redis, mongo
  models/      Url, Click, User
  services/    business logic (urlService, analyticsService)
  controllers/ HTTP handlers
  middleware/  rateLimiter, auth, validate
  routes/      route table
  kafka/       producer (in-process) + consumer (separate process)
  websocket/   WS gateway with Redis pub/sub fan-out
  utils/       logger, base62/nanoid id generator
  app.js       Express composition
  server.js    HTTP + WS bootstrap
load-tests/    k6 scripts
docker-compose.yml
```
