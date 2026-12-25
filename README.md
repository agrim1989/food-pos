# 🍔 Food POS

[![CI](https://github.com/agrim1989/food-pos/actions/workflows/ci.yml/badge.svg)](https://github.com/agrim1989/food-pos/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

A full-stack point-of-sale app for multi-branch food outlets. Every change to an item or variant is audited, shown in a grouped activity feed, and can be rolled back in one call.

**Stack:** FastAPI · MongoDB (Beanie ODM) · React 18 · TypeScript · Tailwind CSS · Docker

---

## Quick Start

```bash
git clone https://github.com/agrim1989/food-pos.git
cd food-pos
docker compose up --build
```

To start again with fresh demo data, run `docker compose down -v` first. This deletes the local database.

| Service | URL |
|---|---|
| **Frontend** | http://localhost:3000 |
| **API Docs (Swagger)** | http://localhost:8000/docs |
| **MongoDB** | localhost:27017 |

---

## Seed Data (auto-loaded on first startup)

### Users — password: `password` for all

These accounts and the `SECRET_KEY` in `docker-compose.yml` are for local demos only. Change both before deploying.

| Username | Name | Role | Branch Access |
|---|---|---|---|
| `admin` | Admin User | admin | All branches |
| `john` | John Doe | manager | Koramangala |
| `sarah` | Sarah Kim | manager | Indiranagar |
| `ravi` | Ravi Sharma | staff | Koramangala |
| `meera` | Meera Patel | staff | Indiranagar |

### Branches
- **Koramangala** — 80 Feet Road, Bengaluru (manager: Priya Nair)
- **Indiranagar** — 100 Feet Road, Bengaluru (manager: Arjun Mehta)

### Items per branch (12 total, 30+ variants)
Each branch has: Burgers (2–3), Sides (2), Beverages (2) with Size/Spice/Flavour properties.

---

## Features

### Data model
| Data | Where |
|---|---|
| Item: Name, Brand, Category, Product Code, Branch ID | `models/item.py` |
| Variant: Name, Selling Price, Cost Price, Quantity, Properties | `models/variant.py` |
| Properties as key-value pairs (Size, Spice Level, etc.) | `VariantProperty` embedded doc |

### Catalog management
| Action | Endpoint |
|---|---|
| Create Item | `POST /api/v1/items` |
| Update Item | `PATCH /api/v1/items/{id}` |
| Delete Item | `DELETE /api/v1/items/{id}` |
| Create Variant | `POST /api/v1/items/{item_id}/variants` |
| Update Variant | `PATCH /api/v1/variants/{id}` |
| Delete Variant | `DELETE /api/v1/variants/{id}` |
| Add property | `PUT /api/v1/variants/{id}/properties` |
| Modify property | `PATCH /api/v1/variants/{id}/properties/{key}` |
| Remove property | `DELETE /api/v1/variants/{id}/properties/{key}` |
| Bulk update variants | `PATCH /api/v1/items/{item_id}/variants/bulk` |

### Audit logging
Every mutation captures:
- **User** — `user_id` + `user_name` from JWT
- **Entity type + ID** — `entity_type` (Item/Variant) + `entity_id`
- **Attributes changed** — `changes: [{attribute, old_value, new_value}]`
- **Timestamp** — UTC datetime
- **Request grouping** — `request_id` ties all changes in one HTTP call together

### Activity feed
- Groups events by `(user_id, item_id, 5-minute time bucket)`
- Single MongoDB aggregation pipeline with `$facet` for pagination
- Human-readable summaries: *"John updated selling_price of Chicken Burger (Regular, Large, XL)"*
- Filterable by `branch_id`, `user_id`, `item_id`

### Rollback
`POST /api/v1/audit/rollback/{request_id}` reverses all changes in a request:
- UPDATE → restores each attribute to `old_value`
- CREATE → soft-deletes the entity
- DELETE → restores `is_deleted = false`
- Every reversal is itself audited under a new `request_id`

### Event bus
`app/services/event_bus.py` — in-process asyncio queue with background consumer:
- `emit(log)` — non-blocking, ~0ms impact on request latency
- Consumer batches inserts every 2s or 50 events
- Graceful shutdown flushes remaining events
- Current default: synchronous (guaranteed delivery). Switch to `emit()` for async.

### Branch-level access
- JWT carries `role` + `allowed_branch_ids`
- `GET /stores/{id}/branches` filters by role: admins see all, staff see only assigned
- Login step 2 shows only permitted branches

---

## API Reference

```
POST   /api/v1/auth/login

GET    /api/v1/stores
GET    /api/v1/stores/{store_id}/branches

GET    /api/v1/items/branch/{branch_id}
POST   /api/v1/items
GET    /api/v1/items/{item_id}
PATCH  /api/v1/items/{item_id}
DELETE /api/v1/items/{item_id}

GET    /api/v1/items/{item_id}/variants
POST   /api/v1/items/{item_id}/variants
PATCH  /api/v1/items/{item_id}/variants/bulk
GET    /api/v1/variants/{variant_id}
PATCH  /api/v1/variants/{variant_id}
DELETE /api/v1/variants/{variant_id}
PUT    /api/v1/variants/{variant_id}/properties          ← add property
PATCH  /api/v1/variants/{variant_id}/properties/{key}   ← modify property
DELETE /api/v1/variants/{variant_id}/properties/{key}   ← remove property

GET    /api/v1/activity-feed?branch_id=&user_id=&item_id=&page=&limit=
GET    /api/v1/audit/entity/{entity_id}
POST   /api/v1/audit/rollback/{request_id}
GET    /api/v1/auth/users-debug    ← verify seeding (dev only)
```

Full interactive docs: **http://localhost:8000/docs**

---

## Design Decisions & Trade-offs

### 1. Synchronous vs Asynchronous Audit Logging

**Current default: Synchronous**

The audit log is written inside the same `async/await` chain as the data mutation, before the HTTP response is returned.

```
Request → mutate data → write audit log → return response
```

| Dimension | Sync | Async (queue) |
|---|---|---|
| Consistency | ✅ Guaranteed — log always matches mutation | ⚠️ Eventual — crash between mutation and flush loses log |
| Latency impact | +5–15ms per write | ~0ms (non-blocking put) |
| Failure mode | Audit failure surfaces as HTTP 500 | Silent loss unless DLQ implemented |
| Complexity | Low | High (consumer task, retry, DLQ, monitoring) |
| Throughput ceiling | ~500–1000 RPS | Scales to queue capacity |

**When to switch to async:** When write throughput exceeds ~500 RPS and the +10ms audit latency is measurable in p99. The `event_bus.py` module is ready — change one import in each service to switch.

**Production async:** Replace the asyncio queue with **Redis Streams** or **RabbitMQ** for at-least-once delivery guarantees and horizontal scaling of the consumer.

---

### 2. Storage vs Readability of Audit Logs

**Choice: Structured JSON per attribute, not text diffs**

Each `AttributeChange` stores:
```json
{ "attribute": "selling_price", "old_value": 149, "new_value": 199 }
```

| Approach | Pros | Cons |
|---|---|---|
| **Structured JSON** (chosen) | Queryable, rollback-ready, UI-friendly | More bytes per document |
| Text diff (`"149 → 199"`) | Human readable | Not queryable, breaks rollback |
| Full document snapshot | Complete, no diff needed | 10–100× storage, slow comparison |

**Storage estimate:**

| Daily mutations | Log size/day | 1-year total |
|---|---|---|
| 1,000 | ~0.5 MB | ~180 MB |
| 10,000 | ~5 MB | ~1.8 GB |
| 100,000 | ~50 MB | ~18 GB |

**Mitigation strategies (as data grows):**
- **TTL index:** Auto-expire logs older than N days (`expireAfterSeconds`)
- **Archive collection:** Move logs > 90 days to `audit_logs_archive` with a weekly cron
- **MongoDB Atlas Online Archive:** Automatically tiers cold data to S3-compatible storage at ~$0.023/GB/month vs $0.25/GB for Atlas storage
- **Compression:** MongoDB's zstd compression reduces audit collection size by 60–70%

---

### 3. Scalability Considerations

#### Indexing Strategy (ESR Rule — Equality, Sort, Range)

| Index | Collection | Purpose |
|---|---|---|
| `(item_id, user_id, timestamp DESC)` | `audit_logs` | Activity feed aggregation — equality on item+user, sort on time |
| `(entity_id, timestamp DESC)` | `audit_logs` | Entity history drawer |
| `(user_id, timestamp DESC)` | `audit_logs` | Admin user audit trail |
| `(request_id)` | `audit_logs` | Rollback lookup |
| `(branch_id, is_deleted)` | `items` | Branch inventory listing |
| `(item_id, is_deleted)` | `variants` | Variant listing per item |

#### Activity Feed Pipeline
The aggregation pipeline uses a single `$facet` stage to count + paginate in one round-trip. The 5-minute bucket is computed as:
```
bucket = timestamp_ms - (timestamp_ms % 300_000)
```
This is derived at query time — nothing extra is stored — keeping the write model lean.

#### Sharding Strategy (at scale)
- **`audit_logs`** → shard on `{ item_id: 1 }` — co-locates all logs for an item on the same shard, making the feed aggregation a single-shard query
- **`items` / `variants`** → shard on `{ branch_id: 1 }` — natural branch isolation, each branch's data lives together
- **`users`** → no sharding needed (small collection)

#### Write vs Read Model Separation
Current: single `audit_logs` collection serves both writes and the read aggregation.

At very high scale (>10M logs/day), consider a **CQRS split**:
- **Write model:** `audit_logs` — append-only, minimal indexes
- **Read model:** `activity_feed_cache` — pre-aggregated documents refreshed by a change stream consumer

The current aggregation pipeline is the foundation for this — it can be run as a materialised view using `$merge` on a schedule.

---

## Tests

```bash
cd backend
pip install -r requirements.txt
python -m pytest

cd ../frontend
npm ci
npm run build
```

The backend tests cover change diffing, authentication, and role checks. They don't need MongoDB.

---

## Project Structure

```
backend/
├── main.py                          # FastAPI app + lifespan
└── app/
    ├── models/
    │   ├── store.py                 # Store document
    │   ├── branch.py                # Branch document
    │   ├── user.py                  # User (bcrypt passwords, roles)
    │   ├── item.py                  # Item document
    │   ├── variant.py               # Variant + VariantProperty
    │   └── audit_log.py             # AuditLog
    ├── db/
    │   ├── database.py              # Motor/Beanie init
    │   └── seeder.py                # Idempotent demo data seeder
    ├── repositories/
    │   └── audit_log_repository.py  # Feed aggregation pipeline
    ├── services/
    │   ├── item_service.py          # Item CRUD + audit emission
    │   ├── variant_service.py       # Variant CRUD + bulk + properties
    │   ├── diff_service.py          # Old→New attribute diff
    │   ├── rollback_service.py      # Request-level rollback
    │   └── event_bus.py             # Async audit event bus
    ├── schemas/schemas.py
    └── api/v1/endpoints/
        ├── auth.py                  # DB-backed login → JWT
        ├── stores.py                # Stores + branches (isolation)
        ├── items.py                 # Item CRUD
        ├── variants.py              # Variant CRUD + properties
        └── audit.py                 # Feed + history + rollback

frontend/
└── src/
    ├── pages/
    │   ├── LoginPage.tsx            # 2-step: login → branch picker
    │   ├── DashboardPage.tsx        # Stats + recent items + activity
    │   ├── ItemsPage.tsx            # Items list with category filter
    │   ├── ItemDetailPage.tsx       # Variants + bulk update + audit drawer
    │   └── ActivityFeedPage.tsx     # Grouped feed + expand + rollback
    └── components/
        ├── layout/Layout.tsx        # Branch-aware sidebar
        ├── items/ItemFormModal.tsx
        ├── variants/
        │   ├── VariantFormModal.tsx
        │   └── BulkUpdateModal.tsx
        └── audit/
            ├── ActionBadge.tsx
            └── AuditHistoryDrawer.tsx
```

---

## Assumptions

1. **Soft deletes only** — items and variants are never hard-deleted; `is_deleted: true` hides them. This preserves audit trail integrity.
2. **Properties are free-form** — no schema validation on property keys. The demo data uses keys such as "Size" and "Spice Level", but any key is accepted.
3. **One store per deployment** — the seeder creates one store. Multi-tenancy can be added by filtering all queries on `store_id`.
4. **JWT expiry** — tokens expire in 24 hours. Production should use refresh tokens.
5. **Bulk update atomicity** — each variant update is an independent `await doc.save()`. A failure mid-batch leaves partial updates. Production would use a MongoDB transaction.

---

## License

[MIT](LICENSE)
