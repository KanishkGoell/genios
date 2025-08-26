"""
User database models
"""

from sqlalchemy import Column, Integer, String, Text, DateTime, Boolean, JSON, Float
from sqlalchemy.sql import func
from app.core.database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    username = Column(String(100), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Basic profile fields
    location = Column(String(255), nullable=True)
    phone = Column(String(50), nullable=True)
    years_of_experience = Column(Integer, nullable=True)
    bio = Column(Text, nullable=True)
    
    # Resume-focused data structure
    experiences = Column(JSON, default=list)  # Work experiences
    projects = Column(JSON, default=list)     # Projects
    education = Column(JSON, default=list)    # Education entries
    
    # Skills and preferences
    skills = Column(JSON, default=list)
    languages = Column(JSON, default=list)
    
    # Salary and preferences
    desired_salary_min = Column(Float, nullable=True)
    desired_salary_max = Column(Float, nullable=True)
    salary_currency = Column(String(10), default="USD")
    remote_preference = Column(String(50), nullable=True)
    
    # Social links
    linkedin_url = Column(String(500), nullable=True)
    github_url = Column(String(500), nullable=True)
    portfolio_url = Column(String(500), nullable=True)
    
    # Profile completion
    profile_completed = Column(Boolean, default=False)
    onboarding_step = Column(Integer, default=0)

class Experience(Base):
    __tablename__ = "experiences"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=False)
    company = Column(String(255), nullable=False)
    role = Column(String(255), nullable=False)
    start_date = Column(String(50), nullable=False)
    end_date = Column(String(50), nullable=True)
    location = Column(String(255), nullable=True)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())