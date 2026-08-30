# GreenPM — Project Management & Sustainability Suite

A full-stack application for managing construction/infrastructure project
lifecycles with a focus on **Earned Value Management (EVM)** and
**Environmental Sustainability** tracking, built for the Nigerian market
(all currency in ₦ Naira).

---

## 1. Architecture

**Client–Server model:**

```
┌─────────────────────┐        HTTPS/JSON        ┌──────────────────────┐
│  React SPA (Vite)   │  ───────────────────────► │  Express REST API    │
│  frontend/           │  ◄─────────────────────── │  backend/             │
└─────────────────────┘                            └──────────┬───────────┘
                                                                │
                                                       better-sqlite3
                                                                │
                                                       ┌────────▼────────┐
                                                       │  greenpm.db      │
                                                       │  (SQLite file)   │
                                                       └──────────────────┘
```

- **Frontend**: React 18 (Hooks, no external state library — component
  state + prop drilling is sufficient at this scale), Vite dev server,
  Axios for API calls, `vis-timeline` for the Gantt chart.
- **Backend**: Node.js + Express, `better-sqlite3` for a zero-config
  embedded database (swap for PostgreSQL in production — see §6
  Migration Path).
- **Auth**: JWT bearer tokens, bcrypt-hashed passwords, role-based
  authorization (`admin`, `project_manager`, `viewer`).
- **Reports**: Generated server-side on demand — `docx` for Word,
  `pdfkit` for PDF — streamed directly to the browser as a download.

---

## 2. Data Models

| Table                     | Purpose                                                              |
|----------------------------|-----------------------------------------------------------------------|
| `users`                    | Accounts, bcrypt password hash, role                                 |
| `projects`                 | Name, location, dates, status, Budget at Completion (BAC)            |
| `tasks`                    | Activities under a project; `parent_task_id` for WBS hierarchy, `depends_on_task_id` for finish-to-start dependencies; PV/EV/AC inputs |
| `sustainability_metrics`   | Time-series carbon footprint (tCO2e) and waste diversion rate (%) per project |
| `report_log`               | Audit trail of every generated report (who, when, format, CPI/SPI snapshot) |

Full DDL: [`backend/models/schema.sql`](backend/models/schema.sql)

## 3. API Endpoints (summary)

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Get JWT |
| GET/POST | `/api/projects` | List / create projects |
| GET/PUT/DELETE | `/api/projects/:id` | Read / update / delete a project |
| GET/POST | `/api/projects/:projectId/tasks` | List / create tasks |
| PUT/DELETE | `/api/tasks/:id` | Update / delete a task |
| POST | `/api/evm/calculate` | Stateless "what-if" EVM calculation |
| GET/POST | `/api/projects/:projectId/sustainability` | List / log sustainability readings |
| GET | `/api/projects/:projectId/sustainability/score` | Current sustainability badge |
| GET | `/api/projects/:projectId/report/docx` | Download Word report |
| GET | `/api/projects/:projectId/report/pdf` | Download PDF report |

Full request/response examples: [`backend/postman_collection.json`](backend/postman_collection.json)
(import directly into Postman).

---

## 4. Running Locally

### Prerequisites
- Node.js ≥ 18

### Backend

```bash
cd backend
npm install
cp .env.example .env        # then edit JWT_SECRET to a long random string
npm run seed                 # creates demo data + admin@greenpm.local / Password123!
npm run dev                  # starts on http://localhost:5000
```

### Frontend

```bash
cd frontend
npm install
npm run dev                  # starts on http://localhost:5173, proxies /api to :5000
```

Open `http://localhost:5173` and log in with the seeded demo account, or
register a new one.

### Running Tests

```bash
cd backend
npm test                     # Mocha/Chai — validates EVM formulas
```

---

## 5. Security Notes

- **Passwords**: hashed with bcrypt (12 salt rounds), never stored or logged in plaintext.
- **SQL injection**: every query uses parameterized `?` placeholders via `better-sqlite3` — no string concatenation of user input into SQL, anywhere.
- **XSS**: all string fields in request bodies are sanitized (`sanitize-html`, tags stripped) before reaching a controller.
- **Transport/headers**: `helmet()` sets standard security headers; `cors` restricts origins via `CORS_ORIGIN`.
- **Rate limiting**: `express-rate-limit` caps requests per IP on `/api`.
- **Authorization**: role checks (`authorize('admin', ...)`) gate destructive/write actions — e.g. only `admin` can delete a project.

Before deploying to production: change `JWT_SECRET`, set `NODE_ENV=production`, put the app behind HTTPS, and consider a managed Postgres instance instead of the local SQLite file.

---

## 6. Migration Path (adding features later)

- **New task field** (e.g. a `risk_rating` column): add the column to `schema.sql` with `ALTER TABLE tasks ADD COLUMN risk_rating TEXT;` (SQLite supports simple `ADD COLUMN` without a full migration tool at this scale), then add it to the `fields` allow-list in `taskController.js` and to the relevant React form.
- **Move from SQLite to PostgreSQL**: swap `config/db.js` for a `pg.Pool`-based module exposing the same `.prepare(sql).get/all/run()`-shaped helpers used throughout the controllers (or adopt Knex/Prisma) — the SQL in `schema.sql` is close to standard ANSI SQL and needs only `AUTOINCREMENT → SERIAL` / `DATETIME → TIMESTAMP` changes.
- **New report format** (e.g. Excel export): add a sibling function to `reportController.js` using `exceljs`, plus a matching route in `reportRoutes.js` and a button in `ReportGenerator.jsx`.
- **Multi-currency support**: the currency formatting is centralized in `backend/utils/currency.js` and `frontend/src/utils/currency.js` — introduce a `currency` column on `projects` and branch the `Intl.NumberFormat` locale/currency code from there.

---

## 7. Logging & Debugging

All backend activity is logged via Winston to `backend/logs/combined.log`
(and `error.log` for errors only), plus the console in development. Look
here first when a calculation looks wrong or a report fails to generate —
every controller logs the action it took (project created, task deleted,
report generated, failed login, etc.) with enough context to trace back
to a specific request.

---

## 8. Folder Structure

```
greenpm/
├── backend/
│   ├── config/db.js              # SQLite connection + schema bootstrap
│   ├── controllers/              # Route handlers (business logic)
│   ├── middleware/                # auth, sanitize, error handler
│   ├── models/schema.sql          # DDL for all tables
│   ├── routes/                    # Express routers
│   ├── tests/evm.test.js          # Mocha/Chai EVM unit tests
│   ├── utils/                     # evmCalculations, currency, logger, seed
│   ├── postman_collection.json
│   ├── server.js
│   └── package.json
└── frontend/
    ├── src/
    │   ├── components/            # Login, Dashboard, ProjectDetail, GanttChart,
    │   │                          # EVMCalculator, SustainabilityTab, ReportGenerator
    │   ├── utils/                 # api.js (axios), currency.js, validation.js
    │   ├── App.jsx
    │   └── main.jsx
    ├── index.html
    ├── vite.config.js
    └── package.json
```
