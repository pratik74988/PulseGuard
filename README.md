# PulseGuard — API Uptime & Incident Tracker

PulseGuard is a lightweight, single-workspace MERN dashboard for monitoring REST API endpoints, measuring response latency, calculating historical uptime percentages, and managing outages through structured incident timelines.

---

## Architecture Overview

```
pulseguard/
├── server/                     # Node.js + Express (ES Modules) + Mongoose
│   ├── src/
│   │   ├── config/db.js        # MongoDB connection lifecycle
│   │   ├── models/             # Service, HealthCheck, Incident schemas
│   │   ├── validators/         # Zod request & query schemas
│   │   ├── middleware/         # Validation, ObjectId check, centralized errors
│   │   ├── services/           # pingService.js (5s timeout, latency & error handling)
│   │   ├── controllers/        # Service, Check/Ping, Incident handlers
│   │   ├── routes/             # Express routers
│   │   ├── seed.js             # Sample data generator (5 services, 100 checks, 1 incident)
│   │   └── app.js              # Express app factory (CORS, JSON, routes)
│   ├── test/api.test.js        # Validation, ObjectId, ping & auto-incident tests
│   ├── server.js               # Entry point with graceful shutdown
│   ├── .env.example
│   └── package.json
├── client/                     # React (Vite) + Tailwind CSS + Lucide + Axios
│   ├── src/
│   │   ├── api/axiosClient.js  # Axios instance with error normalization interceptor
│   │   ├── components/         # Navbar, StatsCard, ServiceModal, ServiceTable,
│   │   │                       # IncidentTimeline, ConfirmDialog, Toast
│   │   ├── pages/              # Dashboard, ServiceDetail, Incidents
│   │   ├── App.jsx             # Routing, dark/light theme persistence, toasts
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
└── README.md
```

### Auto-Incident State Machine

When `POST /api/services/:id/ping` executes:

1. `pingService.js` performs an HTTP GET request with a **5-second timeout** (`PING_TIMEOUT_MS`), measuring elapsed milliseconds via `performance.now()` and catching network/timeout errors (`ECONNABORTED`, `ENOTFOUND`, `ECONNREFUSED`, status mismatches) without crashing the server.
2. A `HealthCheck` document is persisted and the parent `Service` is updated (`currentStatus`, `lastCheckedAt`, `lastLatencyMs`).
3. **Failure with no open incident** (`status !== 'Resolved'`): automatically opens a new `Incident` (`status: 'Investigating'`, `severity: 'SEV-1'` for Production or `'SEV-2'` otherwise) with an initial automated timeline entry.
4. **Success with an open incident**: automatically appends a recovery entry, marks `status: 'Resolved'`, and sets `resolvedAt`.

---

## Prerequisites

- **Node.js** v18+ (v20+ recommended for built-in `node --watch` and `node --test`)
- **MongoDB** v6+ running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string

---

## Quick Start

### 1. Backend Setup

```bash
cd pulseguard/server
cp .env.example .env
npm install
npm run seed    # Populates 5 sample services, 100 health checks, and 1 open incident
npm run dev     # Starts API on http://localhost:5000
```

### 2. Frontend Setup

In a second terminal:

```bash
cd pulseguard/client
cp .env.example .env
npm install
npm run dev     # Starts Vite dev server on http://localhost:5173
```

---

## Environment Variables

### Server (`server/.env`)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `5000` | Port for the Express API server |
| `NODE_ENV` | `development` | Runtime mode (`development`, `production`, `test`) |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/pulseguard` | MongoDB connection string |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin for the frontend |
| `PING_TIMEOUT_MS` | `5000` | Timeout in milliseconds for outbound HTTP pings |

### Client (`client/.env`)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | `http://localhost:5000/api` | Base URL of the PulseGuard backend API |

---

## REST API Documentation

All error responses use a consistent envelope:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [{ "field": "url", "message": "URL must use http:// or https:// protocol" }]
}
```

### Services

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/services` | List all services with aggregated `uptimePercentage`. Supports `?environment=` and `?status=`. |
| `POST` | `/api/services` | Create a new monitored service. |
| `GET` | `/api/services/:id` | Get service details, uptime, open incident (if any), and last 20 health checks. |
| `PUT` | `/api/services/:id` | Update service configuration. |
| `DELETE` | `/api/services/:id` | Delete service and cascade-delete its `HealthCheck` and `Incident` documents. |

### Health Checks

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/services/:id/ping` | Execute live HTTP GET health check (5s timeout), store log, update status, and run auto-incident logic. |

### Incidents

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/incidents` | List incidents populated with service metadata. Supports `?status=` and `?severity=`. |
| `PATCH` | `/api/incidents/:id` | Append a timeline update note and optionally transition status (`Investigating` → `Identified` → `Resolved`). |

### Dashboard Summary & Health

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/dashboard/summary` | Returns `totalServices`, `upCount`, `downCount`, `unknownCount`, `activeIncidents`, `avgLatencyMs`, and `overallUptimePercent`. |
| `GET` | `/api/health` | Basic API server liveness check. |

---

## Running Tests

The backend includes unit and lifecycle tests using Node.js's built-in test runner:

```bash
cd pulseguard/server
npm test
```

Covered cases:
- Zod validation for service creation, updates, URL protocol enforcement, and incident updates
- MongoDB `ObjectId` middleware rejection (`400`) and pass-through
- `pingService.js` success, HTTP status mismatch, and `ECONNABORTED` timeout handling
- Auto-incident creation on first failure, deduplication on repeated failure, and auto-resolution on recovery

---

## Known Limitations

- **Manual-only pings:** Health checks are triggered via the **Ping Now** button or API endpoint; there is no background cron scheduler enabled out of the box.
- **Single-workspace (no auth):** Designed as a lightweight single-workspace DevOps tool without user accounts, RBAC, or multi-tenancy.
- **External ping targets in seed data:** `httpstat.us` and `jsonplaceholder.typicode.com` require outbound internet access from the backend host and may occasionally be rate-limited or slow.
