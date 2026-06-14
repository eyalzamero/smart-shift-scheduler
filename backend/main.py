import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
from routers import roles, users, availability, schedule

# create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Shift Scheduler API")

cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"], 
    allow_headers=["*"],
)

# connect routers
app.include_router(roles.router)
app.include_router(users.router)
app.include_router(availability.router)
app.include_router(schedule.router)
