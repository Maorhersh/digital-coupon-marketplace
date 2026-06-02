# Digital Coupon Marketplace

A production-grade backend for a digital coupon marketplace, with a secured
**reseller REST API**, server-authoritative pricing, an **atomic, race-condition-safe
purchase flow**, an admin CRUD API, and a minimal **React** frontend. Fully Dockerized.

> The focus is the backend: strict business-logic enforcement, RESTful design, and a
> clean **Controller → Service → Repository** architecture.

---

## Table of Contents

1. [Architecture](#architecture)
2. [Tech Stack](#tech-stack)
3. [Quick Start (Docker)](#quick-start-docker)
4. [Configuration & Secrets](#configuration--secrets)
5. [Authentication](#authentication)
6. [Frontend (UI Guide)](#frontend-ui-guide)
7. [API Reference](#api-reference)
8. [Business Rules](#business-rules)
9. [Project Layout](#project-layout)
10. [Local Development (without Docker)](#local-development-without-docker)

---

## Architecture

```
                 ┌─────────────┐      /api (proxy)      ┌──────────────────────────┐
   Browser  ───▶ │  nginx +    │ ─────────────────────▶ │  Express API (Node + TS) │
                 │  React SPA  │                        │                          │
                 └─────────────┘                        │  Controller → Service →  │
                                                         │  Repository              │
                                                         └────────────┬─────────────┘
                                                                      │ pg (SQL + FOR UPDATE)
                                                                      ▼
                                                              ┌──────────────┐
                                                              │ PostgreSQL   │
                                                              └──────────────┘
```

- **Controllers** — HTTP only (parse request, call a service, shape the response).
- **Services** — business logic: pricing, validation, purchase orchestration, field masking.
- **Repositories** — SQL only (parameterized queries, transactions, row locks).

---

## Tech Stack

| Layer            | Choice                                      |
| ---------------- | ------------------------------------------- |
| Backend          | Node.js + TypeScript + Express              |
| Data access      | `pg` (node-postgres), raw parameterized SQL |
| Database         | PostgreSQL 16                               |
| Frontend         | React + Vite + TypeScript                   |
| Containerization | Docker & Docker Compose                     |

---

## Quick Start (Docker)

**Prerequisites:** Docker + Docker Compose.

**1. Create a `.env` file** in the project root (it is gitignored — never commit it).
Paste the block below. The **admin token shown is the one you paste into the Admin login
box in the UI**, so keep it as-is to run the demo. Choose your own reseller token value.

```bash
# --- PostgreSQL ---
POSTGRES_USER=marketplace
POSTGRES_PASSWORD=marketplace_dev_pw
POSTGRES_DB=marketplace
POSTGRES_HOST=db
POSTGRES_PORT=5432

# --- Backend ---
BACKEND_PORT=3000

# Admin token — paste THIS into the Admin login box in the UI to run the demo.
ADMIN_API_TOKEN=adm_live_59f2df38b68edbb5c6c1b9e41dd6718ed0ac61c1f0ff0110
# Reseller API token — set your own (used only for the reseller REST API via curl/Postman).
RESELLER_API_TOKEN=replace-with-your-own-reseller-token

# --- Frontend ---
FRONTEND_PORT=8080
BACKEND_PUBLISHED_PORT=3000
```

**2. Build and start the whole stack:**

```bash
docker compose up --build
```

Then open:

- **Frontend:** http://localhost:8080
- **Backend API:** http://localhost:3000 (health check: `GET /health`)

The database schema and seed data are created automatically on first start
(`db/init.sql` is run by the Postgres image). **12 demo coupons** are seeded — a mix
of `STRING` codes and `IMAGE` (QR code / barcode) coupons across well-known brands.

To **re-seed** the catalog (wipe the DB volume and recreate it from `db/init.sql`):

```bash
docker compose down -v   # remove containers + the db_data volume
docker compose up -d     # recreate; init.sql runs again on the fresh volume
```

> ℹ️ `db/init.sql` only runs when the database volume is empty, so re-seeding always
> requires `down -v`. Plain `up` after a normal `down` keeps existing data.

---

## Configuration & Secrets

All configuration is supplied via environment variables — **no secrets are hardcoded**,
and the `.env` file is **gitignored** (never committed). Create your own `.env` as shown in
[Quick Start](#quick-start-docker). Key variables:

| Variable                 | Purpose                                   |
| ------------------------ | ----------------------------------------- |
| `POSTGRES_*`             | Database name / credentials / host / port |
| `BACKEND_PORT`           | Port the API listens on                   |
| `RESELLER_API_TOKEN`     | Bearer token for the reseller API         |
| `ADMIN_API_TOKEN`        | Bearer token for the admin API            |
| `FRONTEND_PORT`          | Host port for the frontend (nginx)        |
| `BACKEND_PUBLISHED_PORT` | Host port the API is published on         |

The backend **fails fast at startup** if any required variable is missing.

---

## Authentication

All **reseller** and **admin** endpoints require:

```
Authorization: Bearer <token>
```

A missing or invalid token returns **`401 UNAUTHORIZED`**.

Tokens are **never** hardcoded in the source. They live in your local `.env`
(gitignored) via `RESELLER_API_TOKEN` and `ADMIN_API_TOKEN`. No `.env` file is committed —
you set your own values (see [Quick Start](#quick-start-docker)).

> 🔑 **Admin login (needed to run the demo):** in the UI's Admin tab, paste the admin
> token from your `.env`:
>
> ```
> adm_live_59f2df38b68edbb5c6c1b9e41dd6718ed0ac61c1f0ff0110
> ```
>
> The **reseller** token is whatever you set as `RESELLER_API_TOKEN` in your `.env`; it is
> used only for the reseller REST API (curl/Postman), not the website. For a real deployment,
> generate strong tokens with `openssl rand -hex 24`.

In the `curl` examples below, `$RESELLER_TOKEN` / `$ADMIN_TOKEN` are whatever you set in
`.env`. For convenience you can export them from your `.env`:

```bash
export RESELLER_TOKEN="$(grep RESELLER_API_TOKEN .env | cut -d= -f2)"
export ADMIN_TOKEN="$(grep ADMIN_API_TOKEN .env | cut -d= -f2)"
```

The **customer** endpoints (used by the storefront) are public — pricing is fixed
server-side, so customers can never influence the price.

---

## Frontend (UI Guide)

A minimal React (Vite) SPA at **http://localhost:8080** with two tabs. It is intentionally
thin — all business rules live in the backend; the UI only calls the API.

### Customer tab (public)

- Browse the grid of available coupons (image, name, description, price = minimum sell price).
- Click **Purchase** → buys at the minimum sell price and reveals the coupon you bought
  under **Your Purchases**. A `STRING` coupon shows a text code; an `IMAGE` coupon shows the
  scannable QR / barcode image.
- **Purchases persist** in the browser's `localStorage`, so **Your Purchases** survives tab
  switches and page reloads. (Customers are anonymous — there is no server-side order history —
  so the buyer's revealed codes are kept client-side.)

### Admin tab (token-gated)

- Opens to a **login gate**: only a password box is shown. The entered token is **verified
  against the server** (a successful `GET /admin/products`) before anything else appears —
  a wrong token shows _“Invalid password.”_ and stays locked.
- Once verified, the console reveals: **Create Coupon** form, the full coupons table
  (with cost, margin, derived min-sell price, and SOLD/AVAILABLE status), and **Log out**.
- The admin **session persists across tab switches** (it is held in the top-level `App`
  component), so visiting the Customer tab and returning does not log you out.
- **Delete is disabled for SOLD coupons** — sold coupons are treated as permanent records.
  (UI-level guard; the API still permits it unless server-side enforcement is added.)

### Seed images

- **Card images** (`image_url`) use `placehold.co` branded color tiles (Clearbit's logo API
  was discontinued, so its URLs would render broken). Any public image URL works when creating
  a coupon.
- **`IMAGE`-type secret values** use live QR codes (`api.qrserver.com`) and barcodes
  (`barcode.tec-it.com`). All images load from the internet, so a connection is required.

> Tip: after editing frontend code, rebuild with `docker compose up -d --build frontend`,
> then hard-refresh the browser (`Ctrl+Shift+R`) to bypass cache.

---

## API Reference

Base path: `/api/v1`

### Reseller API (Bearer: reseller token)

| Method | Path                             | Description                              |
| ------ | -------------------------------- | ---------------------------------------- |
| GET    | `/products`                      | List all **unsold** products (masked)    |
| GET    | `/products/{productId}`          | Get one product (masked); 404 if missing |
| POST   | `/products/{productId}/purchase` | Purchase at a proposed `reseller_price`  |

Masked product shape: `{ id, name, description, image_url, price }`
(`price` = computed minimum sell price). `cost_price`, `margin_percentage`, and the
secret `value` are **never** exposed here.

Purchase body: `{ "reseller_price": 120.00 }`
Success: `{ "product_id": "...", "final_price": 120.00, "value_type": "STRING", "value": "ABCD-1234" }`

### Customer API (public)

| Method | Path                                      | Description                                      |
| ------ | ----------------------------------------- | ------------------------------------------------ |
| GET    | `/customer/products`                      | List unsold products (masked)                    |
| GET    | `/customer/products/{productId}`          | Get one product (masked)                         |
| POST   | `/customer/products/{productId}/purchase` | Purchase at the **minimum sell price** (no body) |

### Admin API (Bearer: admin token)

| Method | Path                          | Description                          |
| ------ | ----------------------------- | ------------------------------------ |
| GET    | `/admin/products`             | List all products (pricing + status) |
| GET    | `/admin/products/{productId}` | Get one product                      |
| POST   | `/admin/products`             | Create a coupon                      |
| PUT    | `/admin/products/{productId}` | Update a coupon (partial)            |
| DELETE | `/admin/products/{productId}` | Delete a coupon                      |

Create/update body fields: `name`, `description`, `image_url`, `cost_price`,
`margin_percentage`, `value_type` (`STRING`|`IMAGE`), `value`.

### Error Format

Every error follows:

```json
{ "error_code": "ERROR_NAME", "message": "Human readable message" }
```

| HTTP | `error_code`             |
| ---- | ------------------------ |
| 400  | `RESELLER_PRICE_TOO_LOW` |
| 400  | `VALIDATION_ERROR`       |
| 401  | `UNAUTHORIZED`           |
| 404  | `PRODUCT_NOT_FOUND`      |
| 409  | `PRODUCT_ALREADY_SOLD`   |
| 500  | `INTERNAL_ERROR`         |

---

## Project Layout

```
.
├─ docker-compose.yml          # db + backend + frontend
├─ .env.example                # config template (no real secrets)
├─ db/
│  └─ init.sql                 # schema, trigger, seed data
├─ backend/
│  ├─ Dockerfile
│  └─ src/
│     ├─ index.ts              # entry point
│     ├─ app.ts                # express app + route mounting
│     ├─ config.ts             # env loading/validation
│     ├─ db/pool.ts            # pg pool + withTransaction()
│     ├─ middleware/           # auth, error handler
│     ├─ errors/AppError.ts    # typed errors + factories
│     ├─ repositories/         # SQL (incl. FOR UPDATE row lock)
│     ├─ services/             # pricing, product, purchase logic
│     ├─ controllers/          # HTTP handlers
│     ├─ routes/               # reseller / customer / admin routers
│     └─ types/domain.ts
└─ frontend/                   # React (Vite) SPA, served by nginx
   ├─ Dockerfile
   ├─ nginx.conf               # static serve + /api reverse proxy
   └─ src/
      ├─ App.tsx               # Customer / Admin tabs
      ├─ api/client.ts
      └─ components/{CustomerPanel,AdminPanel}.tsx
```

---

## Local Development (without Docker)

You need a running PostgreSQL with the schema from `db/init.sql` applied, and the
environment variables set (see `.env.example`).

```bash
# Backend
cd backend
npm install
npm run dev        # ts-node-dev, hot reload

# Frontend (in another terminal)
cd frontend
npm install
npm run dev        # Vite dev server on http://localhost:5173, proxies /api -> :3000
```
