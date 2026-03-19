from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_
from database import get_db
import models, schemas

router = APIRouter(tags=["Users"])

@router.get("/users/")
def get_all_users(db: Session = Depends(get_db)):
    return db.query(models.User).all()

@router.post("/users/")
def create_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.tz == user.tz).first()
    if existing: raise HTTPException(status_code=400, detail="User already exists")
    db_user = models.User(name=user.name, role=user.role, tz=user.tz)
    db.add(db_user)
    db.commit()
    return {"status": "User created", "id": db_user.id}

@router.put("/users/{user_id}")
def update_user(user_id: int, user_data: schemas.UserUpdate, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user: raise HTTPException(status_code=404, detail="User not found")
    if user_data.name: user.name = user_data.name
    if user_data.role: user.role = user_data.role
    db.commit()
    return {"status": "User updated"}

@router.delete("/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user: raise HTTPException(status_code=404, detail="User not found")
    db.query(models.Availability).filter(models.Availability.user_id == user_id).delete()
    db.query(models.Schedule).filter(or_(models.Schedule.assigned_user_id == user_id, models.Schedule.secondary_user_id == user_id)).delete()
    db.delete(user)
    db.commit()
    return {"status": "User deleted"}

@router.post("/login/")
def login_user(req: schemas.LoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.tz == req.tz).first()
    if not user: raise HTTPException(status_code=404, detail="User not found")
    return {"id": user.id, "name": user.name, "role": user.role}