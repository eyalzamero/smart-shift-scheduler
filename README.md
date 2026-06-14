# Shift Scheduler

Shift Scheduler is a full-stack web application for managing weekly employee shift schedules. It allows employees to submit availability, lets managers maintain roles and team members, and generates a draft weekly schedule using a constraint-based scheduling algorithm.

The project was built as a practical scheduling system with a FastAPI backend, a SQLite database, and a Next.js frontend.

> Note: Manager access is demo-only for portfolio and local development purposes. The current manager panel uses a simple hardcoded demo code and should not be treated as production authentication.

## Main Features

- Employee login by ID number.
- Employee availability submission for morning, evening, and night shifts.
- Manager panel protected by a simple demo access code.
- Role management, including creating and deleting schedule roles.
- Employee management, including adding, editing, and deleting employees.
- Weekly schedule generation using Google OR-Tools CP-SAT with workload balancing.
- Scheduling constraints for employee availability and consecutive shifts.
- Manual schedule editing, including split evening shift support.
- Schedule publishing flow from draft schedule to published schedule.
- Public weekly schedule view with print support.
- Manual constraints page for managers to update employee availability.

## Tech Stack

### Frontend

- Next.js
- React
- TypeScript
- Tailwind CSS
- Axios
- Lucide React icons

### Backend

- Python
- FastAPI
- SQLAlchemy
- SQLite
- Pydantic
- Google OR-Tools
- Uvicorn

## Project Structure

```text
shift-scheduler/
+-- backend/
|   +-- main.py                  # FastAPI application entry point
|   +-- database.py              # SQLite database connection
|   +-- models.py                # SQLAlchemy database models
|   +-- schemas.py               # Pydantic request schemas
|   +-- routers/
|   |   +-- availability.py      # Availability endpoints
|   |   +-- roles.py             # Role management endpoints
|   |   +-- schedule.py          # Schedule generation and publishing endpoints
|   |   +-- users.py             # Employee and login endpoints
|   +-- services/
|       +-- scheduler.py         # OR-Tools scheduling algorithm
+-- frontend/
|   +-- app/
|   |   +-- page.tsx             # Home navigation page
|   |   +-- employee/page.tsx    # Employee availability page
|   |   +-- manager/page.tsx     # Manager dashboard
|   |   +-- manager/constraints/ # Manual constraints page
|   |   +-- schedule/page.tsx    # Published schedule view
|   +-- lib/api.ts               # Frontend API base URL configuration
|   +-- package.json
|   +-- public/
+-- .env.example                 # Example environment variables
+-- README.md                    # Project documentation
```

## Installation

### Prerequisites

- Node.js and npm
- Python 3.10 or newer

### Backend Setup

From the project root:

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

```bash
# Windows PowerShell
.venv\Scripts\Activate.ps1

# macOS / Linux
source .venv/bin/activate
```

Install backend dependencies:

```bash
pip install -r requirements.txt
```

Optional backend environment variable:

```text
CORS_ORIGINS=http://localhost:3000
MAX_WEEKLY_SHIFTS=7
```

`CORS_ORIGINS` accepts a comma-separated list of allowed frontend origins. If it is not set, the backend defaults to `http://localhost:3000` for local development.

`MAX_WEEKLY_SHIFTS` controls the demo scheduler's soft weekly workload limit. The optimizer first tries to fill required shifts, then balances assignments and minimizes overload above this value.

### Frontend Setup

From the project root:

```bash
cd frontend
npm install
```

Create a local frontend environment file:

```bash
cp ../.env.example .env.local
```

For local development, `.env.example` includes:

```text
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
CORS_ORIGINS=http://localhost:3000
MAX_WEEKLY_SHIFTS=7
```

## How to Run the Project

Run the backend API:

```bash
cd backend
python -m uvicorn main:app --reload
```

The API will run at:

```text
http://127.0.0.1:8000
```

Run the frontend in a second terminal:

```bash
cd frontend
npm run dev
```

The web app will run at:

```text
http://localhost:3000
```

The frontend reads the backend URL from `NEXT_PUBLIC_API_URL`.

## Screenshots

Screenshots can be added here before publishing the repository.

Suggested screenshots:

- Home page
- Employee availability page
- Manager dashboard
- Schedule board
- Published schedule view

## Security and Data Notes

- The manager panel currently uses a hardcoded demo code in the frontend (`1234`). This is included only for portfolio demonstration and local development, and it should be replaced with real authentication before production use.
- The backend stores local data in SQLite (`scheduler.db`). This file may contain employee names, ID numbers, roles, availability, and schedule data, so it should not be committed to GitHub.
- Local generated folders such as `node_modules`, `.next`, and `__pycache__` should stay out of version control.

## Future Improvements

- Add real authentication and role-based authorization.
- Move additional backend configuration into environment variables where needed.
- Add automated backend and frontend tests.
- Improve validation for employee IDs and role assignments.
- Add schedule history and versioning.
- Add deployment configuration for the frontend and backend.
- Improve mobile responsiveness for large schedule tables.
