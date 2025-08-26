"""
User schemas
"""

from pydantic import BaseModel, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime

class UserBase(BaseModel):
    email: EmailStr
    username: str
    full_name: Optional[str] = None

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class Language(BaseModel):
    name: str
    proficiency: str  # native, fluent, conversational, basic

class Experience(BaseModel):
    role: str
    company: str
    start_month: str
    start_year: str
    end_month: Optional[str] = None
    end_year: Optional[str] = None
    currently_working: bool = False
    location: str
    description: str

class Project(BaseModel):
    name: str
    technologies: List[str]
    start_month: str
    start_year: str
    end_month: Optional[str] = None
    end_year: Optional[str] = None
    ongoing: bool = False
    link: Optional[str] = None
    description: str

class Education(BaseModel):
    school_name: str
    degree: str
    field_of_study: str
    gpa: Optional[str] = None
    start_year: str
    end_year: Optional[str] = None

class SalaryPreferences(BaseModel):
    desired_salary_min: Optional[float] = None
    desired_salary_max: Optional[float] = None
    salary_currency: str = "USD"
    remote_preference: Optional[str] = None

class SocialLinks(BaseModel):
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None

class OnboardingStep(BaseModel):
    step: int
    data: Dict[str, Any]

class ResumeUpload(BaseModel):
    filename: str
    content: str  # base64 encoded

class User(UserBase):
    id: int
    is_active: bool
    created_at: datetime
    location: Optional[str] = None
    phone: Optional[str] = None
    years_of_experience: Optional[int] = None
    bio: Optional[str] = None
    experiences: List[Experience] = []
    projects: List[Project] = []
    education: List[Education] = []
    skills: List[str] = []
    languages: List[Language] = []
    desired_salary_min: Optional[float] = None
    desired_salary_max: Optional[float] = None
    salary_currency: str = "USD"
    remote_preference: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    profile_completed: bool = False
    onboarding_step: int = 0
    
    class Config:
        from_attributes = True

class ExperienceBase(BaseModel):
    company: str
    role: str
    start_date: str
    end_date: Optional[str] = None
    location: Optional[str] = None
    description: Optional[str] = None

class ExperienceCreate(ExperienceBase):
    pass

class ExperienceDB(ExperienceBase):
    id: int
    user_id: int
    created_at: datetime
    
    class Config:
        from_attributes = True

class UserProfile(BaseModel):
    full_name: Optional[str] = None
    location: Optional[str] = None
    phone: Optional[str] = None
    years_of_experience: Optional[int] = None
    skills: List[str] = []
    bio: Optional[str] = None
    languages: List[Language] = []
    experiences: List[Experience] = []
    projects: List[Project] = []
    education: List[Education] = []
    desired_salary_min: Optional[float] = None
    desired_salary_max: Optional[float] = None
    salary_currency: Optional[str] = None
    remote_preference: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None

class Token(BaseModel):
    access_token: str
    token_type: str