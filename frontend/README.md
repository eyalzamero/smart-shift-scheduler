# Frontend Setup

This folder contains the Next.js frontend for the Shift Scheduler app.

## Environment

Create a local environment file from the root example:

```bash
cp ../.env.example .env.local
```

Required variable:

```text
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

## Install

```bash
npm install
```

## Run

```bash
npm run dev
```

Open the app at:

```text
http://localhost:3000
```

Make sure the FastAPI backend is running before using the app.

