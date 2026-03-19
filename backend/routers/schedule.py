from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, aliased
from sqlalchemy import or_
from typing import Optional
from database import get_db
import models, schemas
from services.scheduler import generate_weekly_schedule

router = APIRouter(tags=["Schedule"])

@router.post("/generate-schedule/")
def generate_schedule(req: schemas.GenerateRequest, db: Session = Depends(get_db)):
    # קוראים ל-Service החכם שעושה את העבודה עם OR-Tools
    num_slots = generate_weekly_schedule(db, req.start_date)
    return {"status": "Schedule Generated", "slots": num_slots}

@router.get("/schedule/")
def get_schedule(db: Session = Depends(get_db)):
    User1 = aliased(models.User)
    User2 = aliased(models.User)
    results = db.query(models.Schedule, User1, User2)\
        .outerjoin(User1, models.Schedule.assigned_user_id == User1.id)\
        .outerjoin(User2, models.Schedule.secondary_user_id == User2.id)\
        .all()
    output = []
    for s, u1, u2 in results:
        output.append({
            "id": s.id, "date": s.date, "shift": s.shift_type, "role": s.role_required,
            "assigned_user": u1.name if u1 else None, "assigned_user_id": u1.id if u1 else None,
            "secondary_user": u2.name if u2 else None, "secondary_user_id": u2.id if u2 else None
        })
    return output

@router.put("/schedule/{schedule_id}")
def update_schedule(schedule_id: int, user_id: int, secondary_user_id: Optional[int] = None, db: Session = Depends(get_db)):
    slot = db.query(models.Schedule).filter(models.Schedule.id == schedule_id).first()
    if not slot: raise HTTPException(status_code=404, detail="Slot not found")
    
    target_date = slot.date
    current_shift = slot.shift_type 

    def validate_shift_rules(uid, proposed_shift):
        user_shifts_today = db.query(models.Schedule).filter(
            models.Schedule.date == target_date,
            models.Schedule.id != schedule_id, 
            or_(models.Schedule.assigned_user_id == uid, models.Schedule.secondary_user_id == uid)
        ).all()

        for s in user_shifts_today:
            existing_shift = str(s.shift_type)
            
            if existing_shift == proposed_shift:
                raise HTTPException(status_code=400, detail=f"User is already assigned to {existing_shift} shift on this date")
            
            if (existing_shift == "morning" and proposed_shift == "evening") or \
               (existing_shift == "evening" and proposed_shift == "morning"):
               if not (proposed_shift == "evening" and secondary_user_id is not None): 
                   raise HTTPException(status_code=400, detail="Cannot assign morning and evening shifts consecutively (split required)")

            if (existing_shift == "evening" and proposed_shift == "night") or \
               (existing_shift == "night" and proposed_shift == "evening"):
                if not (proposed_shift == "evening" and secondary_user_id is not None):
                    raise HTTPException(status_code=400, detail="Cannot assign evening and night shifts consecutively")

    validate_shift_rules(user_id, current_shift)
    if secondary_user_id:
        validate_shift_rules(secondary_user_id, current_shift)

    slot.assigned_user_id = user_id
    slot.secondary_user_id = secondary_user_id
    db.commit()
    return {"status": "Schedule updated"}

@router.post("/publish-schedule/")
def publish_schedule(db: Session = Depends(get_db)):
    db.query(models.PublishedSchedule).delete()
    drafts = db.query(models.Schedule).all()
    for d in drafts:
        db.add(models.PublishedSchedule(date=d.date, shift_type=d.shift_type, role_required=d.role_required, assigned_user_id=d.assigned_user_id, secondary_user_id=d.secondary_user_id))
    db.commit()
    return {"status": "Schedule published"}

@router.get("/published-schedule/")
def get_published(db: Session = Depends(get_db)):
    User1 = aliased(models.User)
    User2 = aliased(models.User)
    results = db.query(models.PublishedSchedule, User1, User2)\
        .outerjoin(User1, models.PublishedSchedule.assigned_user_id == User1.id)\
        .outerjoin(User2, models.PublishedSchedule.secondary_user_id == User2.id)\
        .all()
    output = []
    for s, u1, u2 in results:
        output.append({
            "id": s.id, "date": s.date, "shift": s.shift_type, "role": s.role_required,
            "assigned_user": u1.name if u1 else None,
            "secondary_user": u2.name if u2 else None
        })
    return output