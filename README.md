# DecodeLabs Project 4 — Full Stack Integration System

[![Full Stack](https://img.shields.io/badge/Architecture-Full%20Stack%20(I--P--O)-10b981.svg)](#)
[![Backend](https://img.shields.io/badge/Backend-Node.js%20%7C%20Express-38bdf8.svg)](#)
[![Database](https://img.shields.io/badge/Database-SQLite3-f59e0b.svg)](#)
[![Security](https://img.shields.io/badge/Security-JWT%20Bearer%20Tokens-f43f5e.svg)](#)

> **Industrial Training Kit (Batch 2026) — Powered by DecodeLabs**  
> *Bridging Sensory UI Interfaces to Cognitive Server Database Vaults via Stateless REST APIs & Defensive Asynchronous Logic.*

---

## 📌 Executive Summary

**Project 4** is the Full-Stack Integration milestone of the DecodeLabs training curriculum. Moving beyond isolated UI components (Project 1) and standalone database APIs (Projects 2 & 3), this project implements a unified **Input-Process-Output (I-P-O)** architecture linking client-side browser interfaces to a server cognitive vault powered by Node.js, Express, and an SQLite database.

---

## 🏗️ Core Engineering Pillars (Slide Specification)

### 1. **Input-Process-Output (I-P-O) Architecture**
- **Stage 1: Input (Sensory Interface)** — Client triggers async HTTP requests across the network (e.g., `GET /api/interns`).
- **Stage 2: Process (Cognitive Vault)** — Node.js/Express backend queries the relational SQLite database and packages payload responses.
- **Stage 3: Output (Motor Response)** — Frontend receives HTTP response and dynamically mutates DOM elements in real-time.

### 2. **RESTful Principles & Idempotency**
- **Stateless Architecture**: Every request carries all required context (JWT Bearer Tokens); the server retains no client session memory between calls.
- **Noun-Based Resource Routing**: `/api/interns` endpoint design.
- **HTTP Diagnostic Matrix**:
  - `GET` — Retrieve records (Idempotent ✅)
  - `POST` — Create new records (Non-Idempotent ❌)
  - `PUT` — Replace entire record (Idempotent ✅)
  - `DELETE` — Remove record (Idempotent ✅)

### 3. **Asynchronous Non-Blocking Execution**
- Native `fetch()` API combined with `async / await` syntax inside the JavaScript Event Loop to prevent browser main-thread freezing.
- Concurrent parallel fetching via `Promise.all()` to retrieve analytics stats and intern data simultaneously.

### 4. **Defensive Programming & Security**
- **Status Diagnostics**: Explicit check of `response.ok` before JSON deserialization to properly handle 4xx/5xx status codes.
- **JWT Bearer Token Security**: Protected write endpoints (`POST`, `PUT`, `DELETE`) requiring signed JWT authorization tokens.
- **DOM Security (XSS Prevention)**: Strict usage of `document.createElement()` and `.textContent` to prevent Cross-Site Scripting.
- **SQL Injection Defense**: Prepared parameterized SQL statements (`WHERE id = ?`) via `better-sqlite3`.

---

## 🛠️ Technology Stack

- **Frontend**: HTML5, Vanilla JavaScript (ES6+), Vanilla CSS (Midnight Emerald & Gold Theme with `Plus Jakarta Sans` typography).
- **Backend**: Node.js, Express framework, `cors`, `jsonwebtoken`.
- **Database**: SQLite3 (`better-sqlite3`) with Write-Ahead Logging (`WAL`) mode.

---

## 📂 Directory Structure

```
├── backend/
│   ├── data/
│   │   └── database.sqlite    # Relational SQLite database
│   ├── database.js            # SQLite connection & prepared SQL statements
│   ├── server.js              # Express REST API & JWT middleware
│   └── package.json           # Backend Node.js dependencies
├── frontend/
│   ├── index.html             # Semantic HTML dashboard UI
│   ├── styles.css             # Glassmorphism Midnight Emerald design system
│   └── app.js                 # Native fetch API engine & DOM logic
├── scratch/
│   └── test_suite.js          # Automated system diagnostic audit script
└── README.md                  # Project documentation
```

---

## ⚡ API Endpoint Reference

### Public Endpoints (Read Only)
- `GET /api/interns` — List all intern records (Supports `?search=` and `?department=` filters)
- `GET /api/interns/:id` — Get single intern profile by ID
- `GET /api/stats` — System analytics (Total count, active count, department breakdown)
- `GET /api/simulate-error/:code` — Error diagnostic simulator (`400`, `401`, `404`, `500`, `408`)

### Authentication & Protected Endpoints (Requires `Authorization: Bearer <TOKEN>`)
- `POST /api/auth/login` — Admin login (`admin@decodelabs.tech` / `password123`) to receive JWT token
- `POST /api/interns` — Register a new intern
- `PUT /api/interns/:id` — Update an existing intern record
- `DELETE /api/interns/:id` — Delete an intern record
- `POST /api/admin/clear-db` — Wipe SQLite database
- `POST /api/admin/reset-db` — Reset database to 5 seed records

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js (v16+ recommended) installed.

### 1. Installation
Navigate to the `backend` directory and install dependencies:
```bash
cd backend
npm install
```

### 2. Running the Server
Start the Express & SQLite backend server:
```bash
node server.js
```
*The backend server will run on `http://localhost:5000`.*

### 3. Launching the Frontend
Open `http://localhost:5000` or double-click `frontend/index.html` directly in your web browser.

---

## 🧪 Running Automated Diagnostics
To execute the 16-point automated system and database audit:
```bash
node scratch/test_suite.js
```

---

## 📜 License & Credits

Powered by **DecodeLabs** — Industrial Training Kit 2026.  
Repository: [github.com/shelby-io1/decodelabs-project-4](https://github.com/shelby-io1/decodelabs-project-4)
