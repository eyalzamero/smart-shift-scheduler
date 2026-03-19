from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
import models, schemas

router = APIRouter(prefix="/roles", tags=["Roles"])

@router.get("/")
def get_all_roles(db: Session = Depends(get_db)):
    return db.query(models.Role).all()

@router.post("/")
def create_role(role: schemas.RoleCreate, db: Session = Depends(get_db)):
    existing = db.query(models.Role).filter(models.Role.name == role.name).first()
    if existing: raise HTTPException(status_code=400, detail="Role already exists")
    db_role = models.Role(name=role.name)
    db.add(db_role)
    db.commit()
    return {"status": "Role created", "id": db_role.id}

@router.delete("/{role_id}")
def delete_role(role_id: int, db: Session = Depends(get_db)):
    role = db.query(models.Role).filter(models.Role.id == role_id).first()
    if not role: raise HTTPException(status_code=404, detail="Role not found")
    db.delete(role)
    db.commit()
    return {"status": "Role deleted"}