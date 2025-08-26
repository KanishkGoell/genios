"""
Chat endpoints with RAG
"""

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
import json
import re

from typing import Dict, Any, List
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User, Experience
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.llm_service import llm_service
from app.services.resume_service import resume_service

router = APIRouter()

@router.post("/", response_model=ChatResponse)
async def chat(
    chat_request: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Get comprehensive user profile for RAG context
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
        "desired_salary_min": current_user.desired_salary_min,
        "desired_salary_max": current_user.desired_salary_max,
        "salary_currency": current_user.salary_currency,
        "remote_preference": current_user.remote_preference,
        "linkedin_url": current_user.linkedin_url,
        "github_url": current_user.github_url,
        "portfolio_url": current_user.portfolio_url
    }
    
    # Build comprehensive RAG context
    rag_context = _build_comprehensive_context(user_profile)
    
    # Build system prompt with full context and tool awareness
    system_prompt = f"""You are Mr Elite, an AI career assistant with access to powerful tools. Use the user's profile to provide personalized advice.

{rag_context}

AVAILABLE TOOLS:
- Resume Generator: Can create tailored resumes based on job descriptions
- Profile Analysis: Can analyze and suggest improvements to user profiles
- Career Guidance: Can provide personalized career advice

When users ask about resumes, CVs, or job applications, offer to generate a tailored resume.
Be conversational and helpful. Answer questions about their profile using their actual data. Keep responses focused and avoid repetition."""

    # Generate response
    response = await llm_service.chat(system_prompt, chat_request.message)
    
    # Generate suggestions based on comprehensive profile
    suggestions = _generate_smart_suggestions(user_profile, chat_request.message)
    
    return ChatResponse(
        message=response,
        suggestions=suggestions[:3],
        metadata={"user_id": current_user.id}
    )


@router.post("/stream")
async def chat_stream(
    chat_request: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Streaming chat endpoint using Server-Sent Events"""
    
    # Get comprehensive user profile for RAG context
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
        "desired_salary_min": current_user.desired_salary_min,
        "desired_salary_max": current_user.desired_salary_max,
        "salary_currency": current_user.salary_currency,
        "remote_preference": current_user.remote_preference,
        "linkedin_url": current_user.linkedin_url,
        "github_url": current_user.github_url,
        "portfolio_url": current_user.portfolio_url
    }
    
    # Build comprehensive RAG context
    rag_context = _build_comprehensive_context(user_profile)
    
    # Build system prompt with full context and tool awareness
    system_prompt = f"""You are Mr Elite, an AI career assistant with access to powerful tools. Use the user's profile to provide personalized advice.

{rag_context}

AVAILABLE TOOLS:
- Resume Generator: Can create tailored resumes based on job descriptions
- Profile Analysis: Can analyze and suggest improvements to user profiles
- Career Guidance: Can provide personalized career advice

When users ask about resumes, CVs, or job applications, offer to generate a tailored resume.
Be conversational and helpful. Answer questions about their profile using their actual data. Keep responses focused and avoid repetition."""

    # Generate suggestions based on comprehensive profile
    suggestions = _generate_smart_suggestions(user_profile, chat_request.message)
    
    async def generate_stream():
        """Generate SSE stream"""
        try:
            # Send initial metadata
            yield f"data: {json.dumps({'type': 'start', 'suggestions': suggestions[:3]})}\n\n"
            
            # Check if this is an explicit resume generation request (from tool selection)
            # Only handle resume generation if explicitly requested via tool, not auto-detected
            resume_request = _detect_resume_request(chat_request.message) if chat_request.message.startswith("RESUME_TOOL:") else None
            
            # Handle resume generation requests
            if resume_request:
                try:
                    # Send status update
                    status_msg = '🔄 Generating your tailored resume...\n\n'
                    yield f"data: {json.dumps({'type': 'chunk', 'content': status_msg})}\n\n"
                    
                    # Use the resume service for generation
                    result = await resume_service.generate_resume(
                        user_profile,
                        resume_request.get("job_description", chat_request.message),
                        resume_request.get("target_role", "Software Engineer")
                    )
                    
                    resume_json, generation_log, pdf_filename = result
                    
                    # Format the resume content for display exactly like main directory
                    content = resume_json.get('content', {})
                    header = content.get('header', {})
                    summary = content.get('summary', '')
                    experiences = content.get('experience', [])
                    projects = content.get('projects', [])
                    education = content.get('education', [])
                    skills = content.get('skills', {})
                    
                    # Build formatted resume display exactly like main directory
                    response_parts = []
                    
                    response_parts.append("✅ **Resume Generated Successfully!**\n\n")
                    response_parts.append(f"# {header.get('name', 'Your Name')}\n")
                    response_parts.append(f"**{header.get('location', '')} | {header.get('email', '')} | {header.get('phone', '')}**\n")
                    
                    links_text = ' | '.join([f"[{link.get('type', link.get('label', ''))}]({link.get('url', '')})" for link in header.get('links', [])])
                    if links_text:
                        response_parts.append(f"{links_text}\n")
                    
                    response_parts.append("\n---\n\n")
                    response_parts.append("## SUMMARY\n")
                    response_parts.append(f"{summary}\n\n")
                    response_parts.append("## SKILLS\n")
                    response_parts.append(f"{', '.join(skills.get('primary', []))}\n\n")
                    response_parts.append("## EXPERIENCE\n")
                    
                    for exp in experiences:
                        response_parts.append(f"\n**{exp.get('company', '')}** — {exp.get('role', '')} ({exp.get('start', '')} – {exp.get('end', '')}, {exp.get('location', '')})\n")
                        for bullet in exp.get('bullets', []):
                            response_parts.append(f"• {bullet}\n")
                    
                    if projects:
                        response_parts.append("\n## PROJECTS\n")
                        for proj in projects:
                            response_parts.append(f"\n**{proj.get('name', '')}**\n")
                            for bullet in proj.get('bullets', []):
                                response_parts.append(f"• {bullet}\n")
                    
                    if education:
                        response_parts.append("\n## EDUCATION\n")
                        for edu in education:
                            response_parts.append(f"\n**{edu.get('school', '')}**, {edu.get('degree', '')} ({edu.get('start', '')} – {edu.get('end', '')})\n")
                            if edu.get('gpa'):
                                response_parts.append(f"GPA: {edu.get('gpa')}\n")
                    
                    response_parts.append("\n---\n\n")
                    response_parts.append("**Generation Summary:**\n")
                    response_parts.append(f"- Tailored for: {resume_json.get('role', 'Software Engineer')} role\n")
                    response_parts.append(f"- Template used: {resume_json.get('sources', {}).get('exemplar_id', 'Professional template')}\n")
                    response_parts.append(f"- {len(experiences)} experiences, {len(projects)} projects included\n")
                    response_parts.append("- Skills optimized for ATS systems\n\n")
                    response_parts.append("The resume has been optimized for the job description and follows industry best practices.\n")
                    
                    if pdf_filename:
                        response_parts.append(f"\n📥 **[Download PDF Resume](/api/resume/download/{pdf_filename})**\n")
                    
                    # Stream each part
                    for part in response_parts:
                        yield f"data: {json.dumps({'type': 'chunk', 'content': part})}\n\n"
                        import asyncio
                        await asyncio.sleep(0.03)  # Slightly faster streaming
                    
                    # Send completion with resume data
                    full_response = "".join(response_parts)
                    metadata = {
                        'tool_used': 'resume_generator',
                        'resume_data': resume_json,
                        'pdf_filename': pdf_filename,
                        'success': True
                    }
                    yield f"data: {json.dumps({'type': 'end', 'full_response': full_response, **metadata})}\n\n"
                    return
                    
                except Exception as e:
                    import traceback
                    traceback.print_exc()
                    error_msg = f"❌ I encountered an issue generating your resume: {str(e)}. Let me help you in other ways instead.\n\n"
                    yield f"data: {json.dumps({'type': 'chunk', 'content': error_msg})}\n\n"
                    # Continue with regular chat
            
            # Regular chat streaming
            full_response = ""
            max_length = 2000  # Limit response length
            word_count = 0
            
            async for chunk in llm_service.chat_stream(system_prompt, chat_request.message):
                # Check length limits
                if len(full_response) >= max_length:
                    break
                
                # Count words to prevent overly long responses
                word_count += len(chunk.split())
                if word_count > 400:  # Limit to ~400 words
                    break
                
                full_response += chunk
                yield f"data: {json.dumps({'type': 'chunk', 'content': chunk})}\n\n"
                
                # Small delay to make streaming feel more natural
                import asyncio
                await asyncio.sleep(0.01)  # 10ms delay
            
            # Send completion signal
            yield f"data: {json.dumps({'type': 'end', 'full_response': full_response})}\n\n"
            
        except Exception as e:
            # Send error
            error_message = "I'm having trouble generating a response. Please try again."
            yield f"data: {json.dumps({'type': 'error', 'message': error_message})}\n\n"
    
    return StreamingResponse(
        generate_stream(),
        media_type="text/plain",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "Content-Type": "text/event-stream",
        }
    )


def _build_comprehensive_context(user_profile: Dict[str, Any]) -> str:
    """Build comprehensive context from user profile"""
    context_parts = []
    
    # Basic info
    if user_profile.get("full_name"):
        context_parts.append(f"Name: {user_profile['full_name']}")
    
    if user_profile.get("email"):
        context_parts.append(f"Email: {user_profile['email']}")
    
    if user_profile.get("location"):
        context_parts.append(f"Location: {user_profile['location']}")
    
    if user_profile.get("phone"):
        context_parts.append(f"Phone: {user_profile['phone']}")
    
    # Skills
    if user_profile.get("skills"):
        skills_str = ", ".join(user_profile["skills"])
        context_parts.append(f"Skills: {skills_str}")
    
    # Languages
    if user_profile.get("languages"):
        languages_info = []
        for lang in user_profile["languages"]:
            if isinstance(lang, dict):
                lang_str = f"{lang.get('name', '')} ({lang.get('proficiency', '')})"
                languages_info.append(lang_str)
        if languages_info:
            context_parts.append(f"Languages: {', '.join(languages_info)}")
    
    # Work Experience
    if user_profile.get("experiences"):
        context_parts.append("\nWork Experience:")
        for exp in user_profile["experiences"]:
            if isinstance(exp, dict):
                company = exp.get("company", "")
                role = exp.get("role", "")
                start_month = exp.get("start_month", "")
                start_year = exp.get("start_year", "")
                end_info = "Present" if exp.get("currently_working") else f"{exp.get('end_month', '')} {exp.get('end_year', '')}"
                location = exp.get("location", "")
                description = exp.get("description", "")
                
                exp_text = f"- {role} at {company} ({start_month} {start_year} - {end_info})"
                if location:
                    exp_text += f", {location}"
                if description:
                    exp_text += f": {description}"
                context_parts.append(exp_text)
    
    # Projects
    if user_profile.get("projects"):
        context_parts.append("\nProjects:")
        for proj in user_profile["projects"]:
            if isinstance(proj, dict):
                name = proj.get("name", "")
                description = proj.get("description", "")
                technologies = proj.get("technologies", [])
                link = proj.get("link", "")
                
                proj_text = f"- {name}"
                if technologies:
                    proj_text += f" (Technologies: {', '.join(technologies)})"
                if description:
                    proj_text += f": {description}"
                if link:
                    proj_text += f" [Link: {link}]"
                context_parts.append(proj_text)
    
    # Education
    if user_profile.get("education"):
        context_parts.append("\nEducation:")
        for edu in user_profile["education"]:
            if isinstance(edu, dict):
                school = edu.get("school_name", "")
                degree = edu.get("degree", "")
                field = edu.get("field_of_study", "")
                start_year = edu.get("start_year", "")
                end_year = edu.get("end_year", "")
                gpa = edu.get("gpa", "")
                
                edu_text = f"- {degree} in {field} from {school}"
                if start_year and end_year:
                    edu_text += f" ({start_year} - {end_year})"
                if gpa:
                    edu_text += f", GPA: {gpa}"
                context_parts.append(edu_text)
    
    # Salary and preferences
    salary_info = []
    if user_profile.get("desired_salary_min") or user_profile.get("desired_salary_max"):
        currency = user_profile.get("salary_currency", "USD")
        if user_profile.get("desired_salary_min") and user_profile.get("desired_salary_max"):
            salary_info.append(f"Salary expectation: {currency} {user_profile['desired_salary_min']:,.0f} - {user_profile['desired_salary_max']:,.0f}")
        elif user_profile.get("desired_salary_min"):
            salary_info.append(f"Minimum salary: {currency} {user_profile['desired_salary_min']:,.0f}")
        elif user_profile.get("desired_salary_max"):
            salary_info.append(f"Maximum salary: {currency} {user_profile['desired_salary_max']:,.0f}")
    
    if user_profile.get("remote_preference"):
        salary_info.append(f"Work preference: {user_profile['remote_preference']}")
    
    if salary_info:
        context_parts.append(f"\nPreferences: {', '.join(salary_info)}")
    
    # Social links
    links = []
    if user_profile.get("linkedin_url"):
        links.append(f"LinkedIn: {user_profile['linkedin_url']}")
    if user_profile.get("github_url"):
        links.append(f"GitHub: {user_profile['github_url']}")
    if user_profile.get("portfolio_url"):
        links.append(f"Portfolio: {user_profile['portfolio_url']}")
    
    if links:
        context_parts.append(f"\nSocial Links: {', '.join(links)}")
    
    return "\n".join(context_parts)


def _generate_smart_suggestions(user_profile: Dict[str, Any], user_message: str) -> List[str]:
    """Generate smart suggestions based on user profile and message"""
    suggestions = []
    
    # Message-based suggestions
    message_lower = user_message.lower()
    
    if any(word in message_lower for word in ["resume", "cv"]):
        suggestions.extend([
            "Help me improve my resume",
            "What should I highlight in my resume?",
            "Generate a tailored resume"
        ])
    elif any(word in message_lower for word in ["job", "career", "work"]):
        suggestions.extend([
            "What jobs should I apply for?",
            "Help me with my job search strategy",
            "What's my career progression path?"
        ])
    elif any(word in message_lower for word in ["skill", "learn", "improve"]):
        suggestions.extend([
            "What skills should I develop?",
            "Recommend learning resources",
            "How can I improve my technical skills?"
        ])
    elif any(word in message_lower for word in ["salary", "compensation", "pay"]):
        suggestions.extend([
            "Is my salary expectation realistic?",
            "How to negotiate salary?",
            "What's the market rate for my role?"
        ])
    else:
        # Profile-based suggestions
        if not user_profile.get("skills"):
            suggestions.append("Tell me about your technical skills")
        
        if not user_profile.get("experiences"):
            suggestions.append("Add your work experience")
        
        if user_profile.get("experiences"):
            current_company = None
            for exp in user_profile["experiences"]:
                if isinstance(exp, dict) and exp.get("currently_working"):
                    current_company = exp.get("company")
                    break
            
            if current_company:
                suggestions.extend([
                    f"How can I grow at {current_company}?",
                    "What's my next career move?",
                    "Should I look for new opportunities?"
                ])
            else:
                suggestions.extend([
                    "Help me find a new job",
                    "What roles match my experience?",
                    "How to improve my job search?"
                ])
        
        # Add general helpful suggestions
        suggestions.extend([
            "Review my profile completeness",
            "Give me career advice",
            "Help me set career goals"
        ])
    
    return suggestions


def _detect_resume_request(message: str) -> Dict[str, Any]:
    """Detect if the message is requesting resume generation"""
    message_lower = message.lower()
    
    # Resume generation keywords
    resume_keywords = [
        "generate resume", "create resume", "build resume", "make resume",
        "generate cv", "create cv", "build cv", "make cv",
        "resume for", "cv for", "tailor resume", "tailor cv",
        "job application", "apply for job"
    ]
    
    # Check if any resume keywords are present
    is_resume_request = any(keyword in message_lower for keyword in resume_keywords)
    
    if not is_resume_request:
        return None
    
    # Try to extract job description and target role
    result = {"is_resume_request": True}
    
    # Look for role mentions
    role_patterns = [
        r"for\s+(?:a\s+)?([a-zA-Z\s]+?)\s+(?:role|position|job)",
        r"as\s+(?:a\s+)?([a-zA-Z\s]+?)(?:\s|$)",
        r"(?:software|web|mobile|data|machine learning|ai|backend|frontend|full stack|devops)\s+(?:engineer|developer|scientist|analyst)"
    ]
    
    for pattern in role_patterns:
        match = re.search(pattern, message_lower)
        if match:
            result["target_role"] = match.group(1).strip().title()
            break
    
    # If the message is long enough, treat it as containing job description
    if len(message) > 100:
        result["job_description"] = message
    
    return result