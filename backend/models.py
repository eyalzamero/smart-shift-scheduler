from sqlalchemy import Column, Integer, String, Boolean, Date, ForeignKey
from database import Base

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