"""
User management endpoints
"""

from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User, Experience
from app.schemas.user import User as UserSchema, UserProfile, ExperienceDB as ExperienceSchema, ExperienceCreate

router = APIRouter()

@router.get("/me", response_model=UserSchema)
async def get_current_user_profile(current_user: User = Depends(get_current_user)):
    return current_user

@router.put("/me", response_model=UserSchema)
async def update_profile(
    profile_data: UserProfile,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Update basic profile fields
    if profile_data.full_name is not None:
        current_user.full_name = profile_data.full_name
    if profile_data.location is not None:
        current_user.location = profile_data.location
    if profile_data.phone is not None:
        current_user.phone = profile_data.phone
    if profile_data.years_of_experience is not None:
        current_user.years_of_experience = profile_data.years_of_experience
    if profile_data.bio is not None:
        current_user.bio = profile_data.bio
    
    # Update JSON fields
    if profile_data.skills is not None:
        current_user.skills = profile_data.skills
    if profile_data.languages is not None:
        current_user.languages = [lang.dict() for lang in profile_data.languages]
    if profile_data.experiences is not None:
        current_user.experiences = [exp.dict() for exp in profile_data.experiences]
    if profile_data.projects is not None:
        current_user.projects = [proj.dict() for proj in profile_data.projects]
    if profile_data.education is not None:
        current_user.education = [edu.dict() for edu in profile_data.education]
    
    # Update salary and preferences
    if profile_data.desired_salary_min is not None:
        current_user.desired_salary_min = profile_data.desired_salary_min
    if profile_data.desired_salary_max is not None:
        current_user.desired_salary_max = profile_data.desired_salary_max
    if profile_data.salary_currency is not None:
        current_user.salary_currency = profile_data.salary_currency
    if profile_data.remote_preference is not None:
        current_user.remote_preference = profile_data.remote_preference
    
    # Update social links
    if profile_data.linkedin_url is not None:
        current_user.linkedin_url = profile_data.linkedin_url
    if profile_data.github_url is not None:
        current_user.github_url = profile_data.github_url
    if profile_data.portfolio_url is not None:
        current_user.portfolio_url = profile_data.portfolio_url
    
    db.commit()
    db.refresh(current_user)
    return current_user

@router.get("/me/experiences", response_model=List[ExperienceSchema])
async def get_user_experiences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return db.query(Experience).filter(Experience.user_id == current_user.id).all()

@router.post("/me/experiences", response_model=ExperienceSchema)
async def add_experience(
    experience_data: ExperienceCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    db_experience = Experience(
        user_id=current_user.id,
        **experience_data.dict()
    )
    db.add(db_experience)
    db.commit()
    db.refresh(db_experience)
    return db_experience

@router.delete("/me/experiences/{experience_id}")
async def delete_experience(
    experience_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    experience = db.query(Experience).filter(
        Experience.id == experience_id,
        Experience.user_id == current_user.id
    ).first()
    
    if not experience:
        raise HTTPException(status_code=404, detail="Experience not found")
    
    db.delete(experience)
    db.commit()
    return {"message": "Experience deleted"}