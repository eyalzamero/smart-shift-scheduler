## i did refactor this file to split it into multiple routers, but here is the old version before refactor for reference

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import create_engine, Column, Integer, String, Boolean, Date, ForeignKey, or_
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session, aliased
from datetime import date, timedelta
from typing import List, Optional
from ortools.sat.python import cp_model  # type: ignore

# == Database Setup ==
DATABASE_URL = "sqlite:///./scheduler.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# == Database Models ==
class Role(Base):
    __tablename__ = "roles"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    tz = Column(String, unique=True, index=True)
    role = Column(String)

class Availability(Base):
    __tablename__ = "availability"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    date = Column(Date)
    shift_type = Column(String) 
    is_available = Column(Boolean, default=True)

class Schedule(Base):
    __tablename__ = "schedule"
    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date)
    shift_type = Column(String)
    role_required = Column(String) 
    assigned_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    secondary_user_id = Column(Integer, nullable=True) 

class PublishedSchedule(Base):
    __tablename__ = "published_schedule"
    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date)
    shift_type = Column(String)
    role_required = Column(String) 
    assigned_user_id = Column(Integer, nullable=True)
    secondary_user_id = Column(Integer, nullable=True)

Base.metadata.create_all(bind=engine)

#=== Schemas ===
class RoleCreate(BaseModel):
    name: str

class UserCreate(BaseModel):
    name: str
    tz: str
    role: str

class UserUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None

class LoginRequest(BaseModel):
    tz: str

class AvailabilityCreate(BaseModel):
    user_id: int
    date: date
    shift_type: str
    is_available: bool

class GenerateRequest(BaseModel):
    start_date: date

# === App & Logic ===
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"], 
    allow_headers=["*"],
)

def get_db():
    db = SessionLocal()
    try: yield db
    finally: db.close()

# == API ENDPOINTS ==

# === Roles Endpoints ===
@app.get("/roles/")
def get_all_roles(db: Session = Depends(get_db)):
    return db.query(Role).all()

@app.post("/roles/")
def create_role(role: RoleCreate, db: Session = Depends(get_db)):
    existing = db.query(Role).filter(Role.name == role.name).first()
    if existing: raise HTTPException(status_code=400, detail="Role already exists")
    db_role = Role(name=role.name)
    db.add(db_role)
    db.commit()
    return {"status": "Role created", "id": db_role.id}

@app.delete("/roles/{role_id}")
def delete_role(role_id: int, db: Session = Depends(get_db)):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role: raise HTTPException(status_code=404, detail="Role not found")
    db.delete(role)
    db.commit()
    return {"status": "Role deleted"}

# === Users Endpoints ===
@app.get("/users/")
def get_all_users(db: Session = Depends(get_db)):
    return db.query(User).all()

@app.post("/users/")
def create_user(user: UserCreate, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.tz == user.tz).first()
    if existing: raise HTTPException(status_code=400, detail="User already exists")
    db_user = User(name=user.name, role=user.role, tz=user.tz)
    db.add(db_user)
    db.commit()
    return {"status": "User created", "id": db_user.id}

@app.put("/users/{user_id}")
def update_user(user_id: int, user_data: UserUpdate, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user: raise HTTPException(status_code=404, detail="User not found")
    if user_data.name: user.name = user_data.name
    if user_data.role: user.role = user_data.role
    db.commit()
    return {"status": "User updated"}

@app.delete("/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user: raise HTTPException(status_code=404, detail="User not found")
    db.query(Availability).filter(Availability.user_id == user_id).delete()
    db.query(Schedule).filter(or_(Schedule.assigned_user_id == user_id, Schedule.secondary_user_id == user_id)).delete()
    db.delete(user)
    db.commit()
    return {"status": "User deleted"}

@app.post("/login/")
def login_user(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.tz == req.tz).first()
    if not user: raise HTTPException(status_code=404, detail="User not found")
    return {"id": user.id, "name": user.name, "role": user.role}

# === Availability Endpoints ===
@app.post("/availability/")
def set_availability(av: AvailabilityCreate, db: Session = Depends(get_db)):
    existing = db.query(Availability).filter(Availability.user_id == av.user_id, Availability.date == av.date, Availability.shift_type == av.shift_type).first()
    if existing: existing.is_available = av.is_available
    else: db.add(Availability(**av.dict()))
    db.commit()
    return {"status": "updated"}

@app.get("/availability-matrix/")
def get_availability_matrix(start_date: date, db: Session = Depends(get_db)):
    users = db.query(User).all()
    constraints = db.query(Availability).filter(Availability.date >= start_date, Availability.date < start_date + timedelta(days=7), Availability.is_available == False).all()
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

# ====== Schedule Generation =======
@app.post("/generate-schedule/")
def generate_schedule(req: GenerateRequest, db: Session = Depends(get_db)):
    db_roles = db.query(Role).all()
    if not db_roles:
        raise HTTPException(status_code=400, detail="No roles defined in the system. Please add roles first.")
    roles_list = [r.name for r in db_roles]

    db.query(Schedule).delete()
    db.commit()

    all_users = db.query(User).all()
    
    constraints = db.query(Availability).filter(
        Availability.date >= req.start_date,
        Availability.date < req.start_date + timedelta(days=7),
        Availability.is_available == False
    ).all()
    blocked_set = {f"{c.user_id}|{c.date}|{c.shift_type}" for c in constraints}

    shifts_list = ["morning", "evening", "night"]
    num_days = 7
    
    model = cp_model.CpModel()
    shifts = {}
    slots_filled = []

    user_ids = [u.id for u in all_users]
    
    for u in all_users:
        u_roles = [r.strip() for r in (u.role or "").split(',')]
        
        for d in range(num_days):
            current_date = req.start_date + timedelta(days=d)
            for s_idx, s_name in enumerate(shifts_list):
                
                is_blocked = f"{u.id}|{current_date}|{s_name}" in blocked_set
                
                for r_idx, role_name in enumerate(roles_list):
                    if role_name in u_roles and not is_blocked:
                        shifts[(u.id, d, s_idx, r_idx)] = model.NewBoolVar(f'u{u.id}_d{d}_s{s_idx}_r{r_idx}')
                    else:
                        shifts[(u.id, d, s_idx, r_idx)] = model.NewConstant(0)

    # Constraints
    for d in range(num_days):
        for s_idx in range(len(shifts_list)):
            for r_idx in range(len(roles_list)):
                slot_sum = sum(shifts[(uid, d, s_idx, r_idx)] for uid in user_ids)
                model.Add(slot_sum <= 1)
                slots_filled.append(slot_sum)

    for uid in user_ids:
        for d in range(num_days):
            for s_idx in range(len(shifts_list)):
                model.Add(sum(shifts[(uid, d, s_idx, r_idx)] for r_idx in range(len(roles_list))) <= 1)

    # Prevent consecutive shifts
    for uid in user_ids:
        for d in range(num_days):
            is_morning = sum(shifts[(uid, d, 0, r)] for r in range(len(roles_list)))
            is_evening = sum(shifts[(uid, d, 1, r)] for r in range(len(roles_list)))
            is_night   = sum(shifts[(uid, d, 2, r)] for r in range(len(roles_list)))

            model.Add(is_morning + is_evening <= 1)
            model.Add(is_evening + is_night <= 1)
            
    # Rest between days
    for uid in user_ids:
        for d in range(num_days - 1):
            is_night_d = sum(shifts[(uid, d, 2, r)] for r in range(len(roles_list)))
            is_morning_d_plus_1 = sum(shifts[(uid, d+1, 0, r)] for r in range(len(roles_list)))
            model.Add(is_night_d + is_morning_d_plus_1 <= 1)

    model.Maximize(sum(slots_filled))

    solver = cp_model.CpSolver()
    status = solver.Solve(model)

    generated_slots = []
    
    if status == cp_model.OPTIMAL or status == cp_model.FEASIBLE:
        for d in range(num_days):
            current_date = req.start_date + timedelta(days=d)
            for s_idx, s_name in enumerate(shifts_list):
                for r_idx, role_name in enumerate(roles_list):
                    assigned_uid = None
                    for uid in user_ids:
                        if solver.Value(shifts[(uid, d, s_idx, r_idx)]) == 1:
                            assigned_uid = uid
                            break
                    
                    new_slot = Schedule(
                        date=current_date, 
                        shift_type=s_name, 
                        role_required=role_name, 
                        assigned_user_id=assigned_uid
                    )
                    generated_slots.append(new_slot)
    
    for item in generated_slots: db.add(item)
    db.commit()
    return {"status": "Schedule Generated", "slots": len(generated_slots)}

@app.get("/schedule/")
def get_schedule(db: Session = Depends(get_db)):
    User1 = aliased(User)
    User2 = aliased(User)
    results = db.query(Schedule, User1, User2)\
        .outerjoin(User1, Schedule.assigned_user_id == User1.id)\
        .outerjoin(User2, Schedule.secondary_user_id == User2.id)\
        .all()
    output = []
    for s, u1, u2 in results:
        output.append({
            "id": s.id, "date": s.date, "shift": s.shift_type, "role": s.role_required,
            "assigned_user": u1.name if u1 else None, "assigned_user_id": u1.id if u1 else None,
            "secondary_user": u2.name if u2 else None, "secondary_user_id": u2.id if u2 else None
        })
    return output

@app.put("/schedule/{schedule_id}")
def update_schedule(schedule_id: int, user_id: int, secondary_user_id: Optional[int] = None, db: Session = Depends(get_db)):
    slot = db.query(Schedule).filter(Schedule.id == schedule_id).first()
    if not slot: raise HTTPException(status_code=404, detail="Slot not found")
    
    target_date = slot.date
    current_shift = slot.shift_type 

    def validate_shift_rules(uid, proposed_shift):
        user_shifts_today = db.query(Schedule).filter(
            Schedule.date == target_date,
            Schedule.id != schedule_id, 
            or_(Schedule.assigned_user_id == uid, Schedule.secondary_user_id == uid)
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

@app.post("/publish-schedule/")
def publish_schedule(db: Session = Depends(get_db)):
    db.query(PublishedSchedule).delete()
    drafts = db.query(Schedule).all()
    for d in drafts:
        db.add(PublishedSchedule(date=d.date, shift_type=d.shift_type, role_required=d.role_required, assigned_user_id=d.assigned_user_id, secondary_user_id=d.secondary_user_id))
    db.commit()
    return {"status": "Schedule published"}

@app.get("/published-schedule/")
def get_published(db: Session = Depends(get_db)):
    User1 = aliased(User)
    User2 = aliased(User)
    results = db.query(PublishedSchedule, User1, User2)\
        .outerjoin(User1, PublishedSchedule.assigned_user_id == User1.id)\
        .outerjoin(User2, PublishedSchedule.secondary_user_id == User2.id)\
        .all()
    output = []
    for s, u1, u2 in results:
        output.append({
            "id": s.id, "date": s.date, "shift": s.shift_type, "role": s.role_required,
            "assigned_user": u1.name if u1 else None,
            "secondary_user": u2.name if u2 else None
        })
    return output