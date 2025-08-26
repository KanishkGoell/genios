"""
Resume generation endpoints - exact copy of main directory functionality
"""

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from typing import Dict, Any, Optional
import logging
import os

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.services.resume_service import resume_service
from app.services.pdf_converter import generate_pdf_from_resume

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/generate")
async def generate_resume_endpoint(
    request: Dict[str, Any],
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Generate a tailored resume - exact copy of main directory functionality"""
    try:
        job_description = request.get("job_description", "")
        target_role = request.get("target_role", "Software Engineer")
        
        if not job_description:
            raise HTTPException(status_code=400, detail="Job description is required")
        
        # Build comprehensive user profile in the exact format expected by main directory
        user_profile = {
            "full_name": current_user.full_name,
            "email": current_user.email,
            "location": current_user.location,
            "phone": current_user.phone,
            "skills": current_user.skills or [],
            "languages": current_user.languages or [],
            "experiences": current_user.experiences or [],
            "projects": current_user.projects or [],
            "education": current_user.education or [],
            "linkedin_url": current_user.linkedin_url,
            "github_url": current_user.github_url,
            "portfolio_url": current_user.portfolio_url
        }
        
        # Generate resume using the resume service
        result = await resume_service.generate_resume(user_profile, job_description, target_role)
        resume_json, generation_log, pdf_filename = result
        
        return {
            "success": True,
            "resume_json": resume_json,
            "generation_log": generation_log,
            "pdf_filename": pdf_filename,
            "message": "Resume generated successfully"
        }
        
    except Exception as e:
        logger.error(f"Resume generation error: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate resume: {str(e)}"
        )


@router.get("/health")
async def health():
    """Health check endpoint - matches main directory"""
    return {"ok": True, "agent": "resume"}


@router.post("/exemplars/ingest")
async def ingest_exemplars(request: Dict[str, Any]):
    """Ingest exemplars for resume generation - matches main directory"""
    try:
        # Use resume service for exemplar management
        exemplars = request.get("exemplars", [])
        if not exemplars:
            raise HTTPException(status_code=400, detail="No exemplars provided")
        
        # For now, just return success - exemplars are built into the service
        return {"count": len(exemplars)}
        
    except Exception as e:
        logger.error(f"Exemplar ingestion error: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to ingest exemplars: {str(e)}"
        )


@router.get("/templates")
async def get_resume_templates():
    """Get available resume templates"""
    try:
        # Get templates from resume service
        exemplars = resume_service.exemplars
        
        templates = []
        for exemplar in exemplars:
            templates.append({
                "id": exemplar["exemplar_id"],
                "name": f"{exemplar['seniority'].title()} {exemplar['role']}",
                "seniority": exemplar["seniority"],
                "role": exemplar["role"],
                "years_range": f"{exemplar['years_min']}-{exemplar['years_max']} years",
                "description": f"Template optimized for {exemplar['seniority']} level {exemplar['role']} positions"
            })
        
        return {
            "success": True,
            "templates": templates
        }
        
    except Exception as e:
        logger.error(f"Error fetching templates: {e}")
        raise HTTPException(
            status_code=500,
            detail="Failed to fetch resume templates"
        )


@router.post("/preview")
async def preview_resume(
    request: Dict[str, Any],
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Preview resume without full generation"""
    try:
        # Use resume service for preview functionality
        
        job_description = request.get("job_description", "")
        target_role = request.get("target_role", "Software Engineer")
        
        # Build user profile
        user_profile = {
            "full_name": current_user.full_name,
            "experiences": current_user.experiences or [],
            "projects": current_user.projects or [],
            "skills": current_user.skills or []
        }
        
        # Calculate years of experience
        years_exp = resume_service._calculate_years_experience(user_profile["experiences"])
        
        # Select exemplar using resume service logic
        exemplar = resume_service._select_exemplar(years_exp, target_role)
        
        # Rank experiences and projects using resume service
        exp_scores = await resume_service._rank_experiences(job_description, user_profile["experiences"])
        proj_scores = await resume_service._rank_projects(job_description, user_profile["projects"])
        
        blueprint = exemplar["layout_blueprint"]
        sections = blueprint.get("sections", {})
        
        max_exp = sections.get("experience", {}).get("max_items", min(4, len(user_profile["experiences"])))
        max_proj = sections.get("projects", {}).get("max_items", min(3, len(user_profile["projects"])))
        
        selected_exp_indices = [idx for idx, _ in exp_scores[:max_exp]]
        selected_proj_indices = [idx for idx, _ in proj_scores[:max_proj]]
        
        # Optimize skills using resume service logic
        optimized_skills = resume_service._optimize_skills(user_profile["skills"], job_description)
        
        return {
            "success": True,
            "preview": {
                "template": {
                    "name": f"{exemplar['seniority'].title()} {exemplar['role']}",
                    "seniority": exemplar["seniority"],
                    "section_order": blueprint.get("section_order", []),
                    "exemplar_id": exemplar["exemplar_id"]
                },
                "selected_experiences": selected_exp_indices,
                "selected_projects": selected_proj_indices,
                "top_skills": optimized_skills[:10],
                "years_experience": years_exp
            }
        }
        
    except Exception as e:
        logger.error(f"Resume preview error: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate preview: {str(e)}"
        )


@router.get("/download/{filename}")
async def download_resume(filename: str):
    """Download a generated resume PDF"""
    try:
        # Security check - only allow PDF files
        if not filename.endswith('.pdf'):
            raise HTTPException(status_code=400, detail="Invalid file type")
        
        # Check if file exists in output directory
        output_dir = os.path.join(os.getcwd(), "output")
        file_path = os.path.join(output_dir, filename)
        
        if not os.path.exists(file_path):
            raise HTTPException(status_code=404, detail="File not found")
        
        # Return file
        return FileResponse(
            path=file_path,
            filename=filename,
            media_type='application/pdf'
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Download error: {e}")
        raise HTTPException(
            status_code=500,
            detail="Failed to download file"
        )