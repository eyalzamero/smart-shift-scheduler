from pydantic import BaseModel
from datetime import date
from typing import Optional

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