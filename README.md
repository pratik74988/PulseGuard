# PulseGuard — API Uptime & Incident Tracker

A lightweight, full-stack MERN dashboard for monitoring REST API endpoints, tracking response latency, calculating historical uptime percentages, running automated background health checks, and managing outages through structured incident timelines.

---

## Features & Functionality

- **Real-Time Operations Dashboard**
  - Top KPI summary cards: Total Services, Services Up, Services Down, Overall Uptime %, Average Latency (ms), and Active Incidents.
  - Search by service name or endpoint URL, and filter by environment (`Production`, `Staging`, `Development`) or status (`UP`, `DOWN`, `UNKNOWN`).
  - One-click **Ping Now** button with loading state, add/edit service modal with inline validation, and confirmation dialog before cascade deletion.
- **Automated Background Monitoring (`node-cron`)**
  - Periodically pings all registered endpoints (default: every 60 seconds via `PING_CRON`) with an overlap lock so slow targets cannot stack sweeps.
  - Toggleable via `ENABLE_SCHEDULER` and gracefully stopped on server shutdown.
- **Service Detail & Latency Analytics**
  - Dedicated view per endpoint showing uptime percentage, average latency, expected HTTP status, and total checks.
  - Responsive latency bar chart of the last 20 health checks with hover tooltips and a chronological check log table (status code, response time, pass/fail badge, error message).
- **Automated Incident Lifecycle & Timeline**
  - Automatically opens an `Investigating` incident when a ping fails and no open incident exists for that service (`SEV-1` for Production, `SEV-2` for Staging/Development).
  - Prevents duplicate incidents on consecutive failures.
  - Automatically appends a recovery note, sets status to `Resolved`, and stamps `resolvedAt` when the endpoint recovers.
  - Dedicated **Incidents** page filtered by status and severity, with an interactive timeline form to post investigation notes and transition status manually.
- **UX Polish**
  - Persistent dark/light theme toggle, loading skeletons, empty states, active incident badge in the navbar, and toast notifications for API actions.

---

## Technologies Used

| Layer | Stack |
| :--- | :--- |
| **Frontend** | React 18 (Vite), Tailwind CSS, React Router, Lucide React, Axios |
| **Backend** | Node.js (ES Modules), Express 4, Axios, Zod, `node-cron`, CORS, `dotenv` |
| **Database** | MongoDB, Mongoose 8 |
| **Testing** | Node.js built-in test runner (`node --test`) |

---

## Application Architecture

PulseGuard follows a monorepo layout with strict separation of concerns between `server/` and `client/`:

```text
pulseguard/
├── server/                         # Node.js + Express (ES Modules) + Mongoose
│   ├── src/
│   │   ├── config/db.js            # MongoDB connection lifecycle
│   │   ├── models/
│   │   │   ├── Service.js          # Monitored endpoint schema
│   │   │   ├── HealthCheck.js      # Check log schema (status code, latency, error)
│   │   │   └── Incident.js         # Incident & timeline updates schema
│   │   ├── validators/schemas.js   # Zod request & query schemas
│   │   ├── middleware/
│   │   │   ├── validate.js         # Zod & MongoDB ObjectId validation
│   │   │   └── errorHandler.js     # Centralized JSON error handler
│   │   ├── services/
│   │   │   ├── pingService.js      # HTTP GET ping logic, 5s timeout, latency timer
│   │   │   └── schedulerService.js # node-cron background monitoring sweeps
│   │   ├── controllers/
│   │   │   ├── serviceController.js
│   │   │   ├── checkController.js  # Shared runServiceCheck + auto-incident logic
│   │   │   └── incidentController.js
│   │   ├── routes/
│   │   │   ├── serviceRoutes.js
│   │   │   ├── checkRoutes.js
│   │   │   └── incidentRoutes.js
│   │   ├── seed.js                 # Seeds 5 services, 100 checks, and 1 open incident
│   │   └── app.js                  # Express app factory (CORS, JSON, routes)
│   ├── test/api.test.js            # Unit & lifecycle tests
│   ├── server.js                   # Entry point & graceful shutdown
│   ├── .env.example
│   └── package.json
├── client/                         # React (Vite) + Tailwind CSS
│   ├── src/
│   │   ├── api/axiosClient.js      # Configured Axios instance with error interceptor
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   ├── StatsCard.jsx
│   │   │   ├── ServiceModal.jsx
│   │   │   ├── ServiceTable.jsx
│   │   │   ├── IncidentTimeline.jsx
│   │   │   ├── ConfirmDialog.jsx
│   │   │   └── Toast.jsx
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── ServiceDetail.jsx
│   │   │   └── Incidents.jsx
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
└── README.md
```

### Data Flow & Auto-Incident State Machine

1. A health check is triggered either manually (`POST /api/services/:id/ping`) or automatically by `schedulerService.js`.
2. `pingService.js` sends an HTTP `GET` request with a 5-second timeout (`PING_TIMEOUT_MS`), measures latency with `performance.now()`, and normalizes errors (`ECONNABORTED`, `ENOTFOUND`, `ECONNREFUSED`, HTTP mismatches) without crashing Express.
3. `runServiceCheck` persists a `HealthCheck` document and updates the parent `Service` (`currentStatus`, `lastCheckedAt`, `lastLatencyMs`).
4. `reconcileIncident` checks for an existing open incident (`status !== 'Resolved'`) and either creates a new `Investigating` incident on first failure or resolves the open incident on recovery.

### REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/services` | List services with aggregated `uptimePercentage` (`?environment=`, `?status=`). |
| `POST` | `/api/services` | Create a new service (Zod-validated). |
| `GET` | `/api/services/:id` | Get service details, uptime stats, active incident, and last 20 checks. |
| `PUT` | `/api/services/:id` | Update service details. |
| `DELETE` | `/api/services/:id` | Delete service and cascade-delete its `HealthCheck` and `Incident` records. |
| `POST` | `/api/services/:id/ping` | Execute live health check and run auto-incident reconciliation. |
| `GET` | `/api/incidents` | List incidents populated with service metadata (`?status=`, `?severity=`). |
| `PATCH` | `/api/incidents/:id` | Append a timeline note and optionally update status. |
| `GET` | `/api/dashboard/summary` | Aggregate KPI counts, average latency, and overall uptime percentage. |
| `GET` | `/api/health` | Basic API server liveness check. |

---

## Setup & Installation Instructions

### Prerequisites
- **Node.js** v18+ (v20+ recommended for `--watch` and `--test`)
- **MongoDB** v6+ running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string

### 1. Clone the Repository
```bash
git clone https://github.com/pratik74988/pulseguard.git
cd pulseguard
```

### 2. Backend Setup
```bash
cd server
cp .env.example .env       # On Windows PowerShell: Copy-Item .env.example .env
npm install
```

Configure `server/.env`:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `5000` | Port for the Express API server |
| `NODE_ENV` | `development` | Runtime environment (`development`, `production`, `test`) |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/pulseguard` | MongoDB connection string |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin for the frontend |
| `PING_TIMEOUT_MS` | `5000` | Timeout in milliseconds for outbound HTTP pings |
| `ENABLE_SCHEDULER` | `true` | Set to `false` to disable background cron monitoring |
| `PING_CRON` | `*/1 * * * *` | Cron expression for automated checks (default: every 60s) |

### 3. Frontend Setup
```bash
cd ../client
cp .env.example .env       # On Windows PowerShell: Copy-Item .env.example .env
npm install
```

Configure `client/.env`:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | `http://localhost:5000/api` | Base URL for the PulseGuard backend API |

---

## Running the Application

### 1. Seed Sample Data (Optional)
From `server/`, populate 5 sample services, 100 health check logs, and 1 active `SEV-1` incident:
```bash
cd server
npm run seed
```

### 2. Start the Backend Server
```bash
cd server
npm run dev
```
The API will start on **`http://localhost:5000`**, and the background scheduler will log:
```text
[Scheduler] Background monitoring active (cron: "*/1 * * * *").
```

### 3. Start the Frontend Client
In a second terminal:
```bash
cd client
npm run dev
```
Open **`http://localhost:5173`** in your browser.

### 4. Run Backend Tests
```bash
cd server
npm test
```

---

## Screenshots & Demo

> Replace the placeholder paths below with your captured screenshots (e.g., inside a `docs/screenshots/` folder).
![1](docs/1.png)
![2](docs/2.png)
---

## AI Development Experience — Using Code0

During the development of PulseGuard, **Code0** was used as an AI coding assistant to speed up scaffolding, keep validation and error handling consistent across layers, and debug backend issues quickly while I reviewed, tested, and verified the running application locally.

Using Code0 helped maintain a clean separation of concerns between models, controllers, middleware, and services, and made iterating on features (such as adding automated background scheduling after the initial MVP) much faster.

### Specific Tasks Where Code0 Was Used

1. **Monorepo Scaffolding & Mongoose Schema Design:** Generated the initial `server/` and `client/` structure along with the `Service`, `HealthCheck`, and `Incident` Mongoose schemas and MongoDB indexes.
2. **Validation, Error Handling & Ping Service Implementation:** Wrote Zod request/query validation schemas, ObjectId validation middleware, the centralized error response envelope, and `pingService.js` with 5-second timeout handling and latency measurement via `performance.now()`.
3. **Auto-Incident Lifecycle & Shared Check Runner:** Implemented the `reconcileIncident` state machine to automatically open, deduplicate, and resolve incidents, and extracted `runServiceCheck` so manual pings and scheduled checks share the same code path.
4. **Automated Background Scheduler (`node-cron`):** Added `schedulerService.js` with configurable cron intervals (`PING_CRON`), an `ENABLE_SCHEDULER` toggle, and an in-memory overlap lock wired into graceful shutdown in `server.js`.
5. **Debugging & Testing:** Diagnosed and fixed a relative ES module import bug in `server/src/seed.js`, and generated unit/lifecycle tests in `server/test/api.test.js` covering Zod validation, ObjectId checks, ping timeouts, and auto-incident transitions.
