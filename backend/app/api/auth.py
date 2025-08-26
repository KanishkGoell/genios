"""
Authentication endpoints
"""

from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
import base64
import re

from app.core.config import settings
from app.core.database import get_db
from app.core.security import verify_password, get_password_hash, create_access_token, get_current_user
from app.models.user import User
from app.schemas.user import UserCreate, UserLogin, Token, User as UserSchema, OnboardingStep, ResumeUpload
from app.services.resume_parser import ResumeParser

router = APIRouter()

@router.post("/register", response_model=Token)
async def register(user_data: UserCreate, db: Session = Depends(get_db)):
    # Check if user exists
    if db.query(User).filter(User.email == user_data.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    
    if db.query(User).filter(User.username == user_data.username).first():
        raise HTTPException(status_code=400, detail="Username already taken")
    
    # Create user
    hashed_password = get_password_hash(user_data.password)
    db_user = User(
        email=user_data.email,
        username=user_data.username,
        full_name=user_data.full_name,
        hashed_password=hashed_password
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    
    # Create token
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": str(db_user.id)}, expires_delta=access_token_expires
    )
    
    return {"access_token": access_token, "token_type": "bearer"}

@router.post("/login", response_model=Token)
async def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == form_data.username).first()
    
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": str(user.id)}, expires_delta=access_token_expires
    )
    
    return {"access_token": access_token, "token_type": "bearer"}

@router.post("/login-json", response_model=Token)
async def login_json(user_data: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == user_data.username).first()
    
    if not user or not verify_password(user_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )
    
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": str(user.id)}, expires_delta=access_token_expires
    )
    
    return {"access_token": access_token, "token_type": "bearer"}

@router.post("/parse-resume")
async def parse_resume(resume_data: ResumeUpload):
    """Parse uploaded resume and return structured data"""
    parser = ResumeParser()
    try:
        # Parse the resume using the actual parser
        parsed_data = await parser.parse_resume(resume_data.content, resume_data.filename)
        
        # Transform the parsed data to match frontend expectations
        result = {
            "full_name": parsed_data.get("full_name", ""),
            "email": parsed_data.get("email", ""),
            "phone": parsed_data.get("phone", ""),
            "location": parsed_data.get("location", ""),
            "experiences": transform_experiences(parsed_data.get("experiences", [])),
            "projects": transform_projects(parsed_data.get("projects", [])),
            "education": transform_education(parsed_data.get("education", [])),
            "skills": parsed_data.get("skills", []),
            "languages": parsed_data.get("languages", []),
            "social_links": parsed_data.get("social_links", {
                "linkedin_url": "",
                "github_url": "",
                "portfolio_url": ""
            })
        }
        
        # Debug logging
        print(f"Parsed {len(result['experiences'])} experiences")
        print(f"Parsed {len(result['education'])} education entries")
        print(f"Parsed {len(result['projects'])} projects")
        
        return result
        
    except Exception as e:
        print(f"Resume parsing error: {e}")
        import traceback
        traceback.print_exc()
        # Return empty structure on error
        return {
            "full_name": "",
            "email": "",
            "phone": "",
            "location": "",
            "experiences": [],
            "projects": [],
            "education": [],
            "skills": [],
            "languages": [],
            "social_links": {
                "linkedin_url": "",
                "github_url": "",
                "portfolio_url": ""
            }
        }

def transform_experiences(experiences):
    """Transform experiences to frontend format"""
    transformed = []
    for exp in experiences:
        # Parse start_date (could be "July 2025" or "2025")
        start_date = exp.get("start_date", "")
        start_month = ""
        start_year = ""
        
        if start_date:
            # Try to extract month and year
            month_year_match = re.search(r'(\w+)\s+(\d{4})', start_date)
            if month_year_match:
                start_month = month_year_match.group(1)
                start_year = month_year_match.group(2)
            else:
                # Just year
                year_match = re.search(r'\d{4}', start_date)
                if year_match:
                    start_year = year_match.group()
        
        # Parse end_date
        end_date = exp.get("end_date")
        end_month = ""
        end_year = ""
        currently_working = False
        
        if end_date:
            month_year_match = re.search(r'(\w+)\s+(\d{4})', end_date)
            if month_year_match:
                end_month = month_year_match.group(1)
                end_year = month_year_match.group(2)
            else:
                year_match = re.search(r'\d{4}', end_date)
                if year_match:
                    end_year = year_match.group()
        else:
            currently_working = True
        
        # Only add if we have at least company or role
        if exp.get("company") or exp.get("role"):
            transformed.append({
                "role": exp.get("role", ""),
                "company": exp.get("company", ""),
                "start_month": start_month,
                "start_year": start_year,
                "end_month": end_month,
                "end_year": end_year,
                "currently_working": currently_working,
                "location": exp.get("location", ""),
                "description": exp.get("description", "")
            })
    
    return transformed

def transform_education(education):
    """Transform education to frontend format"""
    if not education:
        return []
    
    # Handle both old format (dict) and new format (list)
    if isinstance(education, dict):
        return [{
            "school_name": education.get("university", ""),
            "degree": education.get("highest_education", ""),
            "field_of_study": education.get("field_of_study", ""),
            "gpa": "",
            "start_year": str(education.get("graduation_year", "") - 4) if education.get("graduation_year") else "",
            "end_year": str(education.get("graduation_year", "")) if education.get("graduation_year") else ""
        }]
    elif isinstance(education, list):
        return education  # Already in correct format
    else:
        return []

def transform_projects(projects):
    """Transform projects to frontend format"""
    if not projects:
        return []
    
    transformed = []
    for proj in projects:
        if isinstance(proj, dict) and proj.get('name'):
            # Parse dates if available
            start_month = proj.get('start_month', '')
            start_year = proj.get('start_year', '')
            end_month = proj.get('end_month', '')
            end_year = proj.get('end_year', '')
            
            transformed.append({
                "name": proj.get("name", ""),
                "technologies": proj.get("technologies", []),
                "start_month": start_month,
                "start_year": start_year,
                "end_month": end_month,
                "end_year": end_year,
                "ongoing": proj.get("ongoing", False),
                "link": proj.get("link", ""),
                "description": proj.get("description", "")
            })
    
    return transformed

@router.post("/complete-onboarding")
def complete_onboarding(
    onboarding_data: OnboardingStep,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Complete onboarding step and update user profile"""
    data = onboarding_data.data
    
    # Update user fields based on onboarding data
    if "basic_info" in data:
        basic = data["basic_info"]
        current_user.full_name = basic.get("full_name", current_user.full_name)
        current_user.location = basic.get("location")
        current_user.phone = basic.get("phone")
    
    if "education" in data:
        current_user.education = data["education"]
    
    if "experiences" in data:
        current_user.experiences = data["experiences"]
    
    if "projects" in data:
        current_user.projects = data["projects"]
    
    if "skills" in data:
        current_user.skills = data["skills"]
    
    if "languages" in data:
        current_user.languages = data["languages"]
    
    if "salary_preferences" in data:
        salary = data["salary_preferences"]
        current_user.desired_salary_min = salary.get("desired_salary_min")
        current_user.desired_salary_max = salary.get("desired_salary_max")
        current_user.salary_currency = salary.get("salary_currency", "USD")
        current_user.remote_preference = salary.get("remote_preference")
    
    if "social_links" in data:
        social = data["social_links"]
        current_user.linkedin_url = social.get("linkedin_url")
        current_user.github_url = social.get("github_url")
        current_user.portfolio_url = social.get("portfolio_url")
    
    # Update onboarding step
    current_user.onboarding_step = onboarding_data.step
    
    # Mark profile as completed if final step
    if onboarding_data.step >= 7:
        current_user.profile_completed = True
    
    db.commit()
    db.refresh(current_user)
    
    return {"message": "Onboarding step completed", "user": current_user}