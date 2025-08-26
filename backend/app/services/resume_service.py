"""
Resume generation service for Mr Elite 2
"""

import logging
import json
import os
from typing import List, Dict, Any, Tuple, Optional
from datetime import datetime
from collections import OrderedDict

from app.services.llm_service import llm_service
from app.services.pdf_converter import generate_pdf_from_resume
from app.core.config import settings

logger = logging.getLogger(__name__)


class ResumeService:
    """Resume generation service"""
    
    def __init__(self):
        self.exemplars = self._get_default_exemplars()
        self.initialized = True
    
    async def generate_resume(
        self,
        user_profile: Dict[str, Any],
        job_description: str,
        target_role: str = "Software Engineer"
    ) -> Tuple[Dict[str, Any], List[str]]:
        """Generate a tailored resume"""
        generation_log = []
        
        try:
            # 1. Select best exemplar based on experience
            years_exp = self._calculate_years_experience(user_profile.get("experiences", []))
            exemplar = self._select_exemplar(years_exp, target_role)
            generation_log.append(f"Selected resume template suitable for {exemplar.get('seniority', 'mid-level')} role")
            
            # 2. Rank and select experiences and projects
            experiences = user_profile.get("experiences", [])
            projects = user_profile.get("projects", [])
            
            exp_scores = await self._rank_experiences(job_description, experiences)
            proj_scores = await self._rank_projects(job_description, projects)
            
            blueprint = exemplar["layout_blueprint"]
            sections = blueprint.get("sections", {})
            
            max_exp = sections.get("experience", {}).get("max_items", min(4, len(experiences)))
            max_proj = sections.get("projects", {}).get("max_items", min(3, len(projects)))
            
            selected_experiences = self._select_top_items(experiences, exp_scores, max_exp)
            selected_projects = self._select_top_items(projects, proj_scores, max_proj)
            
            generation_log.append(f"Selected top {len(selected_experiences)} experiences and {len(selected_projects)} projects")
            
            # 3. Generate tailored summary
            summary = await self._generate_summary(user_profile, job_description, target_role, sections.get("summary", {}).get("max_chars", 350))
            generation_log.append("Generated tailored professional summary")
            
            # 4. Rewrite experience descriptions for better impact
            bullets_rewritten = 0
            
            # Rewrite experience descriptions
            exp_config = sections.get("experience", {})
            for exp in selected_experiences:
                if exp.get("description"):
                    new_description = await self._rewrite_description(
                        job_description,
                        exp["description"],
                        f"role={exp.get('role', '')}, company={exp.get('company', '')}",
                        exp_config.get("description_max_chars", 200)
                    )
                    exp["description"] = new_description
                    bullets_rewritten += 1
            
            # Rewrite project descriptions
            proj_config = sections.get("projects", {})
            for proj in selected_projects:
                if proj.get("description"):
                    new_description = await self._rewrite_description(
                        job_description,
                        proj["description"],
                        f"project={proj.get('name', '')}, tech={', '.join(proj.get('technologies', []))}",
                        proj_config.get("description_max_chars", 180)
                    )
                    proj["description"] = new_description
                    bullets_rewritten += 1
            
            if bullets_rewritten > 0:
                generation_log.append(f"Rewrote {bullets_rewritten} descriptions for better impact")
            
            # 5. Optimize skills ordering
            optimized_skills = self._optimize_skills(user_profile.get("skills", []), job_description)
            if len(optimized_skills) > 2:
                generation_log.append(f"Reordered skills to highlight key technologies like '{optimized_skills[0]}' and '{optimized_skills[1]}'")
            
            # 6. Build final resume
            resume = await self._build_resume(
                user_profile,
                selected_experiences,
                selected_projects,
                summary,
                optimized_skills,
                exemplar,
                target_role
            )
            
            # 7. Save resume and generate PDF
            await self._save_resume(resume, user_profile.get("full_name", "User"))
            
            # 8. Generate PDF
            pdf_filename = generate_pdf_from_resume(resume, user_profile.get("full_name", "User"))
            if pdf_filename:
                generation_log.append("Generated PDF version for download")
            
            return resume, generation_log, pdf_filename
            
        except Exception as e:
            logger.error(f"Resume generation error: {e}")
            raise
    
    async def _rank_experiences(self, jd_text: str, experiences: List[Dict]) -> List[Tuple[int, float]]:
        """Rank experiences against job description"""
        if not experiences:
            return []
        
        scores = []
        jd_skills = self._extract_skills_from_jd(jd_text)
        
        for i, exp in enumerate(experiences):
            # Calculate recency score (more recent = higher score)
            recency_score = self._calculate_recency_score(exp)
            
            # Calculate skill overlap score
            exp_description = exp.get("description", "")
            skill_score = self._calculate_text_similarity(jd_text, exp_description)
            
            # Calculate role relevance
            role_score = self._calculate_role_relevance(exp.get("role", ""), jd_text)
            
            # Combined score
            total_score = 0.4 * recency_score + 0.3 * skill_score + 0.3 * role_score
            scores.append((i, total_score))
        
        return sorted(scores, key=lambda x: x[1], reverse=True)
    
    async def _rank_projects(self, jd_text: str, projects: List[Dict]) -> List[Tuple[int, float]]:
        """Rank projects against job description"""
        if not projects:
            return []
        
        scores = []
        jd_skills = self._extract_skills_from_jd(jd_text)
        
        for i, proj in enumerate(projects):
            # Calculate technology overlap
            proj_techs = proj.get("technologies", [])
            tech_score = self._jaccard_similarity(jd_skills, proj_techs)
            
            # Calculate description relevance
            proj_description = proj.get("description", "")
            desc_score = self._calculate_text_similarity(jd_text, proj_description)
            
            # Combined score
            total_score = 0.6 * tech_score + 0.4 * desc_score
            scores.append((i, total_score))
        
        return sorted(scores, key=lambda x: x[1], reverse=True)
    
    def _select_top_items(self, items: List[Dict], scores: List[Tuple[int, float]], max_items: int) -> List[Dict]:
        """Select top items based on scores"""
        selected_indices = [idx for idx, _ in scores[:max_items]]
        return [items[i] for i in selected_indices]
    
    async def _generate_summary(self, user_profile: Dict, job_description: str, target_role: str, max_chars: int) -> str:
        """Generate a tailored professional summary"""
        system_prompt = """
        You are a professional resume writer. Create a concise, impactful professional summary that:
        - Highlights relevant experience and skills for the target role
        - Includes 1-2 quantifiable achievements when possible
        - Matches the job description requirements
        - Is written in third person
        - Stays within the character limit
        
        Write ONLY the summary, no additional text.
        """
        
        # Build context from user profile
        skills = ", ".join(user_profile.get("skills", [])[:10])
        years_exp = self._calculate_years_experience(user_profile.get("experiences", []))
        
        user_prompt = f"""
        Job Description: {job_description}
        
        Candidate Profile:
        - Name: {user_profile.get('full_name', 'Candidate')}
        - Experience: {years_exp} years
        - Skills: {skills}
        - Target Role: {target_role}
        - Location: {user_profile.get('location', '')}
        
        Write a professional summary (max {max_chars} characters) tailored to this job.
        """
        
        summary = await llm_service.chat(system_prompt, user_prompt)
        return summary.strip()[:max_chars]
    
    async def _rewrite_description(
        self,
        jd_text: str,
        description: str,
        context: str,
        max_chars: int
    ) -> str:
        """Rewrite description for better impact"""
        if not description:
            return description
        
        system_prompt = """
        You are an expert resume writer. Rewrite the description to be:
        - Action-oriented and impactful
        - Quantified when possible
        - Relevant to the job description
        - Concise and professional
        - Within character limits
        
        Write only the improved description.
        """
        
        user_prompt = f"""
        Job Description: {jd_text}
        Context: {context}
        Original description: {description}
        Max characters: {max_chars}
        
        Rewrite this description to be more impactful and relevant.
        """
        
        rewritten = await llm_service.chat(system_prompt, user_prompt)
        return rewritten.strip()[:max_chars]
    
    def _optimize_skills(self, skills: List[str], jd_text: str) -> List[str]:
        """Optimize skills ordering based on job description"""
        jd_skills = self._extract_skills_from_jd(jd_text)
        jd_skills_lower = [skill.lower() for skill in jd_skills]
        
        # Sort skills: JD-relevant skills first, then others
        relevant_skills = []
        other_skills = []
        
        for skill in skills:
            if skill.lower() in jd_skills_lower:
                relevant_skills.append(skill)
            else:
                other_skills.append(skill)
        
        return relevant_skills + other_skills
    
    async def _build_resume(
        self,
        user_profile: Dict,
        experiences: List[Dict],
        projects: List[Dict],
        summary: str,
        skills: List[str],
        exemplar: Dict,
        target_role: str
    ) -> Dict[str, Any]:
        """Build the final resume structure"""
        blueprint = exemplar["layout_blueprint"]
        section_order = blueprint.get("section_order", ["header", "summary", "experience", "projects", "education", "skills"])
        
        # Build content sections
        content_map = {
            "header": {
                "name": user_profile.get("full_name", ""),
                "location": user_profile.get("location", ""),
                "email": user_profile.get("email", ""),
                "phone": user_profile.get("phone", ""),
                "links": self._build_links(user_profile),
            },
            "summary": summary,
            "experience": experiences,
            "projects": projects,
            "education": user_profile.get("education", [])[:2],  # Usually just 1-2
            "skills": {
                "primary": skills[:15],
                "others": skills[15:]
            }
        }
        
        # Order sections according to exemplar
        ordered_content = OrderedDict()
        for section in section_order:
            if section in content_map and content_map[section]:
                ordered_content[section] = content_map[section]
        
        # Build final resume
        resume = {
            "doc_type": "resume",
            "role": target_role,
            "status": "draft",
            "description": f"AI-generated resume tailored for {target_role} role",
            "layout": blueprint,
            "content": ordered_content,
            "sources": {
                "exemplar_id": exemplar["exemplar_id"],
                "profile_items_used": len(experiences) + len(projects)
            },
            "generated_at": datetime.utcnow().isoformat() + "Z"
        }
        
        return resume
    
    def _build_links(self, user_profile: Dict) -> List[Dict]:
        """Build links section from user profile"""
        links = []
        
        if user_profile.get("linkedin_url"):
            links.append({
                "type": "LinkedIn",
                "url": user_profile["linkedin_url"]
            })
        
        if user_profile.get("github_url"):
            links.append({
                "type": "GitHub", 
                "url": user_profile["github_url"]
            })
        
        if user_profile.get("portfolio_url"):
            links.append({
                "type": "Portfolio",
                "url": user_profile["portfolio_url"]
            })
        
        return links
    
    async def _save_resume(self, resume: Dict[str, Any], user_name: str):
        """Save resume to output directory"""
        try:
            # Create output directory if it doesn't exist
            output_dir = os.path.join(os.getcwd(), "output")
            os.makedirs(output_dir, exist_ok=True)
            
            safe_name = "".join(c for c in user_name if c.isalnum() or c in (' ', '-', '_')).rstrip()
            filename = f"resume_{safe_name}_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.json"
            filepath = os.path.join(output_dir, filename)
            
            with open(filepath, 'w', encoding='utf-8') as f:
                json.dump(resume, f, ensure_ascii=False, indent=2)
            
            logger.info(f"Resume saved to {filepath}")
            
        except Exception as e:
            logger.warning(f"Failed to save resume: {e}")
    
    def _calculate_years_experience(self, experiences: List[Dict]) -> int:
        """Calculate total years of experience"""
        if not experiences:
            return 0
        
        total_months = 0
        current_year = datetime.now().year
        
        for exp in experiences:
            start_year = exp.get("start_year", current_year)
            end_year = exp.get("end_year", current_year) if not exp.get("currently_working") else current_year
            
            if isinstance(start_year, (int, str)) and isinstance(end_year, (int, str)):
                try:
                    years_diff = int(end_year) - int(start_year)
                    total_months += max(0, years_diff * 12)
                except (ValueError, TypeError):
                    continue
        
        return max(0, total_months // 12)
    
    def _select_exemplar(self, years_experience: int, target_role: str) -> Dict:
        """Select best exemplar based on experience and role"""
        # Determine seniority level
        seniority = (
            "student" if years_experience < 1 else
            "junior" if years_experience < 3 else
            "mid" if years_experience < 6 else
            "senior"
        )
        
        # Find matching exemplar
        for exemplar in self.exemplars:
            if exemplar["seniority"] == seniority:
                return exemplar
        
        # Fallback to mid-level
        return self.exemplars[1]  # mid-level exemplar
    
    def _calculate_recency_score(self, experience: Dict) -> float:
        """Calculate recency score for experience (0-1)"""
        current_year = datetime.now().year
        
        if experience.get("currently_working"):
            return 1.0
        
        end_year = experience.get("end_year", current_year)
        try:
            years_ago = current_year - int(end_year)
            # Score decreases with age, but never goes below 0.1
            return max(0.1, 1.0 - (years_ago * 0.1))
        except (ValueError, TypeError):
            return 0.5
    
    def _calculate_text_similarity(self, text1: str, text2: str) -> float:
        """Simple text similarity based on common words"""
        if not text1 or not text2:
            return 0.0
        
        words1 = set(text1.lower().split())
        words2 = set(text2.lower().split())
        
        intersection = len(words1.intersection(words2))
        union = len(words1.union(words2))
        
        return intersection / union if union > 0 else 0.0
    
    def _calculate_role_relevance(self, role: str, jd_text: str) -> float:
        """Calculate how relevant a role is to the job description"""
        if not role or not jd_text:
            return 0.0
        
        role_words = set(role.lower().split())
        jd_words = set(jd_text.lower().split())
        
        # Look for role-related keywords in JD
        role_keywords = ["engineer", "developer", "manager", "analyst", "designer", "architect", "lead", "senior", "junior"]
        
        relevance_score = 0.0
        for word in role_words:
            if word in jd_words:
                relevance_score += 0.3
            if word in role_keywords and word in jd_text.lower():
                relevance_score += 0.5
        
        return min(1.0, relevance_score)
    
    def _extract_skills_from_jd(self, jd_text: str) -> List[str]:
        """Extract technical skills from job description"""
        # Common technical skills (simplified - in production, use more sophisticated NLP)
        common_skills = [
            "python", "java", "javascript", "typescript", "react", "node.js", "angular", "vue",
            "docker", "kubernetes", "aws", "azure", "gcp", "sql", "mongodb", "postgresql",
            "git", "ci/cd", "jenkins", "terraform", "linux", "machine learning", "ai",
            "fastapi", "django", "flask", "spring", "express", "redis", "elasticsearch",
            "html", "css", "sass", "webpack", "babel", "npm", "yarn", "graphql", "rest",
            "microservices", "devops", "agile", "scrum", "jira", "confluence"
        ]
        
        jd_lower = jd_text.lower()
        found_skills = []
        
        for skill in common_skills:
            if skill in jd_lower:
                found_skills.append(skill)
        
        return found_skills
    
    def _jaccard_similarity(self, set1: List[str], set2: List[str]) -> float:
        """Calculate Jaccard similarity between two sets"""
        set1_lower = set([s.lower() for s in set1])
        set2_lower = set([s.lower() for s in set2])
        
        intersection = len(set1_lower.intersection(set2_lower))
        union = len(set1_lower.union(set2_lower))
        
        if union == 0:
            return 0.0
        
        return intersection / union
    
    def _get_default_exemplars(self) -> List[Dict]:
        """Get default exemplars"""
        return [
            {
                "exemplar_id": "student_001",
                "role": "Software Engineer",
                "seniority": "student",
                "years_min": 0,
                "years_max": 1,
                "industry": "Technology",
                "keywords": ["internship", "student", "entry-level", "graduate"],
                "layout_blueprint": {
                    "section_order": ["header", "summary", "education", "projects", "experience", "skills"],
                    "sections": {
                        "summary": {"max_chars": 250},
                        "experience": {"max_items": 2, "description_max_chars": 150},
                        "projects": {"max_items": 3, "description_max_chars": 140},
                        "education": {"max_items": 1},
                        "skills": {"max_primary": 10}
                    }
                }
            },
            {
                "exemplar_id": "junior_swe_001",
                "role": "Software Engineer",
                "seniority": "junior",
                "years_min": 1,
                "years_max": 3,
                "industry": "Technology",
                "keywords": ["programming", "coding", "development", "software"],
                "layout_blueprint": {
                    "section_order": ["header", "summary", "experience", "projects", "education", "skills"],
                    "sections": {
                        "summary": {"max_chars": 300},
                        "experience": {"max_items": 3, "description_max_chars": 150},
                        "projects": {"max_items": 2, "description_max_chars": 140},
                        "education": {"max_items": 1},
                        "skills": {"max_primary": 12}
                    }
                }
            },
            {
                "exemplar_id": "mid_swe_001",
                "role": "Software Engineer",
                "seniority": "mid",
                "years_min": 3,
                "years_max": 6,
                "industry": "Technology",
                "keywords": ["development", "architecture", "team", "collaboration"],
                "layout_blueprint": {
                    "section_order": ["header", "summary", "experience", "projects", "skills", "education"],
                    "sections": {
                        "summary": {"max_chars": 350},
                        "experience": {"max_items": 4, "description_max_chars": 180},
                        "projects": {"max_items": 2, "description_max_chars": 160},
                        "education": {"max_items": 1},
                        "skills": {"max_primary": 15}
                    }
                }
            },
            {
                "exemplar_id": "senior_swe_001",
                "role": "Senior Software Engineer",
                "seniority": "senior",
                "years_min": 6,
                "years_max": 20,
                "industry": "Technology",
                "keywords": ["leadership", "architecture", "mentoring", "senior"],
                "layout_blueprint": {
                    "section_order": ["header", "summary", "experience", "projects", "skills", "education"],
                    "sections": {
                        "summary": {"max_chars": 400},
                        "experience": {"max_items": 4, "description_max_chars": 200},
                        "projects": {"max_items": 2, "description_max_chars": 180},
                        "education": {"max_items": 1},
                        "skills": {"max_primary": 18}
                    }
                }
            }
        ]


# Global resume service instance
resume_service = ResumeService()