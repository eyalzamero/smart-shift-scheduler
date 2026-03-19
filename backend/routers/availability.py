from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import date, timedelta
from database import get_db
import models, schemas

router = APIRouter(tags=["Availability"])

@router.post("/availability/")
def set_availability(av: schemas.AvailabilityCreate, db: Session = Depends(get_db)):
    existing = db.query(models.Availability).filter(models.Availability.user_id == av.user_id, models.Availability.date == av.date, models.Availability.shift_type == av.shift_type).first()
    if existing: existing.is_available = av.is_available
    else: db.add(models.Availability(**av.dict()))
    db.commit()
    return {"status": "updated"}

@router.get("/availability-matrix/")
def get_availability_matrix(start_date: date, db: Session = Depends(get_db)):
    users = db.query(models.User).all()
    constraints = db.query(models.Availability).filter(models.Availability.date >= start_date, models.Availability.date < start_date + timedelta(days=7), models.Availability.is_available == False).all()
    constraint_set = {f"{c.user_id}|{c.date}|{c.shift_type}" for c in constraints}
    matrix = []
    for user in users:
        user_row = {"id": user.id, "name": user.name, "role": user.role, "tz": user.tz, "unavailable_slots": []}
        current = start_date
        for i in range(7):
            for shift in ["morning", "evening", "night"]:
                if f"{user.id}|{current}|{shift}" in constraint_set:
                    user_row["unavailable_slots"].append(f"{current}|{shift}")
            current += timedelta(days=1)
        matrix.append(user_row)
    return matrix