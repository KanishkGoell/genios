"""
Enhanced resume parsing service combining OpenResume-style parsing with LLM
"""

import base64
import json
import re
import io
from typing import Dict, Any, Optional, List, Tuple
from app.services.llm_service import LLMService

try:
    import PyPDF2
    from docx import Document
    import pdfplumber
    PDF_AVAILABLE = True
except ImportError:
    PDF_AVAILABLE = False
    print("PDF/DOCX parsing libraries not available. Install PyPDF2, python-docx, and pdfplumber for full functionality.")

class ResumeParser:
    def __init__(self):
        self.llm_service = LLMService()
    

    def _score_company_line(self, line: str) -> int:
        """Score how likely a line is to be a company name"""
        score = 0
        line_lower = line.lower()
        
        # Positive indicators for company
        company_indicators = ['inc', 'corp', 'ltd', 'llc', 'group', 'company', 'lab', 'laboratory', 'systems', 'technologies']
        for indicator in company_indicators:
            if indicator in line_lower:
                score += 3
        
        # Location indicators (companies often have locations)
        if re.search(r'[A-Z][a-zA-Z\s]+,\s*[A-Z]{2,}', line):
            score += 2
        
        # Negative indicators (more likely to be role)
        role_indicators = ['engineer', 'developer', 'manager', 'analyst', 'intern', 'specialist', 'coordinator', 'assistant', 'director']
        for indicator in role_indicators:
            if indicator in line_lower:
                score -= 2
        
        return score

    def _score_role_line(self, line: str) -> int:
        """Score how likely a line is to be a job role"""
        score = 0
        line_lower = line.lower()
        
        # Positive indicators for role
        role_indicators = ['engineer', 'developer', 'manager', 'analyst', 'intern', 'specialist', 'coordinator', 'assistant', 'director', 'lead', 'senior', 'junior', 'researcher']
        for indicator in role_indicators:
            if indicator in line_lower:
                score += 3
        
        # Negative indicators (more likely to be company)
        company_indicators = ['inc', 'corp', 'ltd', 'llc', 'group', 'company', 'technologies', 'systems', 'solutions']
        for indicator in company_indicators:
            if indicator in line_lower:
                score -= 3
        
        # Location indicators (roles less likely to have locations)
        if re.search(r'[A-Z][a-zA-Z\s]+,\s*[A-Z]{2,}', line):
            score -= 1
        
        return score

    async def parse_resume(self, file_content: str, filename: str) -> Dict[str, Any]:
        """
        OpenResume-style parsing - no LLM, pure rule-based extraction
        """
        try:
            # Extract text from file
            text_content = self._extract_text_from_file(file_content, filename)

            if not text_content.strip():
                print("No text content extracted from file")
                return self._get_empty_profile()

            print(f"Extracted text length: {len(text_content)} characters")

            # Use OpenResume-style parsing only
            structured_data = self._parse_openresume_style(text_content)
            print(f"OpenResume-style extraction completed")

            return structured_data

        except Exception as e:
            print(f"Error parsing resume: {e}")
            import traceback
            traceback.print_exc()
            return self._get_empty_profile()

    def _parse_openresume_style(self, text: str) -> Dict[str, Any]:
        """
        Parse resume using OpenResume's exact methodology - directly parse the structured format
        """
        # First try to parse if this is already OpenResume JSON format
        if self._is_openresume_json(text):
            return self._parse_openresume_json(text)

        # Otherwise, parse raw text
        lines = [line.strip() for line in text.split('\n') if line.strip()]
        sections = self._group_lines_into_sections(lines)
        result = self._extract_resume_from_sections(sections)

        return result

    def _is_openresume_json(self, text: str) -> bool:
        """Check if the text is OpenResume JSON format"""
        try:
            data = json.loads(text)
            return 'Profile' in data and 'Work Experience' in data
        except:
            return False

    def _parse_openresume_json(self, text: str) -> Dict[str, Any]:
        """Parse OpenResume JSON format directly"""
        try:
            data = json.loads(text)
            result = self._get_empty_profile()

            # Extract Profile
            profile = data.get('Profile', {})
            result['full_name'] = profile.get('Name', '')
            result['email'] = profile.get('Email', '')
            result['phone'] = profile.get('Phone', '')
            result['location'] = profile.get('Location', '')

            # Extract social links if available
            if profile.get('Link'):
                result['social_links'] = {'linkedin_url': profile.get('Link', '')}

            # Extract Work Experience
            work_experiences = data.get('Work Experience', [])
            experiences = []
            for exp in work_experiences:
                if isinstance(exp, dict):
                    experience = {
                        'role': exp.get('Job Title', ''),
                        'company': exp.get('Company', ''),
                        'start_date': '',
                        'end_date': None,
                        'location': '',
                        'description': exp.get('Descriptions', '').replace('<br>', ' • ').replace('&amp;', '&')
                    }

                    # Parse dates from Date field
                    date_str = exp.get('Date', '')
                    if date_str:
                        if '–' in date_str or '-' in date_str:
                            date_parts = re.split(r'[–-]', date_str)
                            if len(date_parts) >= 2:
                                experience['start_date'] = date_parts[0].strip()
                                end_part = date_parts[1].strip()
                                if end_part.lower() not in ['present', 'current']:
                                    experience['end_date'] = end_part
                        else:
                            experience['start_date'] = date_str.strip()

                    # Only add if we have meaningful data
                    if experience['company'] or experience['role']:
                        experiences.append(experience)

            result['experiences'] = experiences

            # Extract Education
            education_data = data.get('Education', [])
            educations = []
            for edu in education_data:
                if isinstance(edu, dict):
                    education = {
                        'school_name': edu.get('School', ''),
                        'degree': edu.get('Degree', ''),
                        'field_of_study': '',
                        'gpa': edu.get('GPA', ''),
                        'start_year': '',
                        'end_year': ''
                    }

                    # Extract field of study from degree
                    degree_text = education['degree']
                    if 'in' in degree_text.lower():
                        parts = degree_text.split(' in ')
                        if len(parts) >= 2:
                            education['degree'] = parts[0].strip()
                            education['field_of_study'] = parts[1].strip()

                    # Parse dates
                    date_str = edu.get('Date', '')
                    if date_str:
                        years = re.findall(r'\d{4}', date_str)
                        if len(years) >= 2:
                            education['start_year'] = years[0]
                            education['end_year'] = years[1]
                        elif len(years) == 1:
                            education['end_year'] = years[0]

                    # Only add if we have meaningful data
                    if education['school_name'] or education['degree']:
                        educations.append(education)

            result['education'] = educations

            # Extract Projects
            projects_data = data.get('Projects', [])
            projects = []

            print(f"DEBUG: Found {len(projects_data)} project entries")

            for i, proj in enumerate(projects_data):
                if isinstance(proj, dict):
                    project_name = proj.get('Project', '')
                    project_desc = proj.get('Descriptions', '')

                    print(f"DEBUG: Project {i+1}: '{project_name}' - Desc length: {len(project_desc)}")

                    # Skip invalid project names
                    if not project_name or project_name in ['Achievements', '1', '']:
                        print(f"DEBUG: Skipping project with invalid name: '{project_name}'")
                        continue

                    project = {
                        'name': project_name,
                        'technologies': [],
                        'start_month': '',
                        'start_year': '',
                        'end_month': '',
                        'end_year': '',
                        'ongoing': False,
                        'link': '',
                        'description': project_desc.replace('<br>', ' • ').replace('&amp;', '&')
                    }

                    # Extract technologies from description
                    desc_text = project['description'].lower()
                    tech_keywords = [
                        'react', 'node', 'python', 'java', 'javascript', 'android', 'kotlin',
                        'firebase', 'mysql', 'mongodb', 'docker', 'aws', 'git', 'html', 'css',
                        'tensorflow', 'pytorch', 'opencv', 'pandas', 'numpy', 'flask', 'django',
                        'camerax', 'ml kit', 'tesseract', 'coil', 'firestore', 'room', 'coroutines',
                        'maps sdk', 'psutil', 'gpt-2', 'bert', 'fasttext', 'glove', 'apriori'
                    ]

                    found_technologies = []
                    for tech in tech_keywords:
                        if tech in desc_text:
                            found_technologies.append(tech.title())

                    project['technologies'] = found_technologies[:10]

                    # Extract GitHub links
                    if 'github' in project['description'].lower():
                        project['link'] = 'https://github.com'  # Placeholder

                    # Special handling for the first project which seems to contain multiple projects
                    if project_name == "Textify: Receipt, Document & Math OCR App" and len(project_desc) > 500:
                        # This project description contains multiple projects, let's split them
                        projects.append(project)

                        # Try to extract additional projects from the description
                        desc_lines = project_desc.split('<br>')
                        current_project = None
                        current_desc = []

                        for line in desc_lines:
                            line = line.strip()
                            if 'Application' in line and ('View on GitHub' in line or 'GitHub' in line):
                                # This looks like a new project
                                if current_project:
                                    # Save previous project
                                    additional_project = {
                                        'name': current_project,
                                        'technologies': [],
                                        'start_month': '',
                                        'start_year': '',
                                        'end_month': '',
                                        'end_year': '',
                                        'ongoing': False,
                                        'link': 'https://github.com',
                                        'description': ' • '.join(current_desc)
                                    }

                                    # Extract technologies for this project too
                                    additional_desc_text = additional_project['description'].lower()
                                    additional_techs = []
                                    for tech in tech_keywords:
                                        if tech in additional_desc_text:
                                            additional_techs.append(tech.title())
                                    additional_project['technologies'] = additional_techs[:10]

                                    projects.append(additional_project)

                                # Start new project
                                current_project = line.replace('View on GitHub', '').strip()
                                current_desc = []
                            elif line.startswith('•') and current_project:
                                current_desc.append(line.lstrip('• ').strip())

                        # Add the last project if exists
                        if current_project and current_desc:
                            additional_project = {
                                'name': current_project,
                                'technologies': [],
                                'start_month': '',
                                'start_year': '',
                                'end_month': '',
                                'end_year': '',
                                'ongoing': False,
                                'link': 'https://github.com',
                                'description': ' • '.join(current_desc)
                            }

                            additional_desc_text = additional_project['description'].lower()
                            additional_techs = []
                            for tech in tech_keywords:
                                if tech in additional_desc_text:
                                    additional_techs.append(tech.title())
                            additional_project['technologies'] = additional_techs[:10]

                            projects.append(additional_project)
                    else:
                        # Regular project
                        projects.append(project)

                    print(f"DEBUG: Added project: '{project['name']}' with {len(project['technologies'])} technologies")

            result['projects'] = projects
            print(f"DEBUG: Total projects added: {len(projects)}")

            # Extract Skills
            skills_data = data.get('Skills', [])
            skills = []
            for skill_section in skills_data:
                if isinstance(skill_section, dict):
                    descriptions = skill_section.get('Descriptions', '')
                    # Parse skills from descriptions
                    skill_text = descriptions.replace('<br>', '\n').replace('&amp;', '&')
                    lines = skill_text.split('\n')

                    for line in lines:
                        if ':' in line:
                            # Split by colon and take the part after
                            parts = line.split(':', 1)
                            if len(parts) > 1:
                                skill_list = parts[1].strip()
                                # Split by commas
                                line_skills = [s.strip() for s in skill_list.split(',') if s.strip()]
                                skills.extend(line_skills)

            result['skills'] = skills[:20]  # Limit to 20 skills

            return result

        except Exception as e:
            print(f"Error parsing OpenResume JSON: {e}")
            return self._get_empty_profile()

    def _group_lines_into_sections(self, lines: List[str]) -> Dict[str, List[str]]:
        """
        Group lines into sections exactly like OpenResume
        """
        sections = {'profile': []}
        current_section = 'profile'

        section_keywords = {
            'experience': ['experience', 'work experience', 'employment', 'work history', 'professional experience'],
            'education': ['education', 'academic background', 'qualifications'],
            'skills': ['skills', 'technical skills', 'core competencies', 'technologies'],
            'projects': ['projects', 'personal projects', 'key projects'],
            'achievements': ['achievements', 'accomplishments', 'awards'],
        }

        print(f"DEBUG: Grouping {len(lines)} lines into sections")

        for line in lines:
            line_lower = line.lower().strip()

            # Check if this line is a section header
            section_found = None
            for section_key, keywords in section_keywords.items():
                if any(keyword == line_lower for keyword in keywords):
                    section_found = section_key
                    print(f"DEBUG: Found section '{section_found}' from line '{line}'")
                    break

            if section_found:
                current_section = section_found
                if current_section not in sections:
                    sections[current_section] = []
            else:
                if current_section not in sections:
                    sections[current_section] = []
                sections[current_section].append(line)

        print(f"DEBUG: Final sections: {list(sections.keys())}")
        for section_name, section_lines in sections.items():
            print(f"DEBUG: Section '{section_name}' has {len(section_lines)} lines")

        return sections

    def _extract_resume_from_sections(self, sections: Dict[str, List[str]]) -> Dict[str, Any]:
        """
        Extract resume data from sections like OpenResume
        """
        result = self._get_empty_profile()

        # Extract profile (name, email, phone, etc.)
        if 'profile' in sections:
            profile_data = self._extract_profile_from_lines(sections['profile'])
            result.update(profile_data)

        # Extract work experience
        if 'experience' in sections:
            experiences = self._extract_work_experiences_openresume(sections['experience'])
            result['experiences'] = experiences

        # Extract education
        if 'education' in sections:
            education = self._extract_education_openresume(sections['education'])
            result['education'] = education

        # Extract projects
        projects = []
        if 'projects' in sections:
            print(f"DEBUG: Found projects section with {len(sections['projects'])} lines")
            projects = self._extract_projects_openresume(sections['projects'])
            print(f"DEBUG: Extracted {len(projects)} projects from dedicated section")
        else:
            print("DEBUG: No dedicated projects section found, searching in other sections")
            # Look for projects in other sections (sometimes they're mixed in)
            all_lines = []
            for section_name, section_lines in sections.items():
                if section_name != 'profile':  # Skip profile section
                    all_lines.extend(section_lines)

            # Look for project indicators in all lines
            project_lines = []
            for line in all_lines:
                if any(indicator in line.lower() for indicator in [
                    'application', 'app', 'project', 'github', 'view on', 'developed', 'built'
                ]):
                    project_lines.append(line)

            if project_lines:
                print(f"DEBUG: Found {len(project_lines)} potential project lines in other sections")
                projects = self._extract_projects_openresume(project_lines)
                print(f"DEBUG: Extracted {len(projects)} projects from mixed content")

        result['projects'] = projects

        # Extract skills
        if 'skills' in sections:
            skills = self._extract_skills_openresume(sections['skills'])
            result['skills'] = skills

        return result

    def _extract_profile_from_lines(self, profile_lines: List[str]) -> Dict[str, Any]:
        """Extract profile information from profile section lines"""
        profile = {}
        all_text = ' '.join(profile_lines)
    
        # Extract name
        for line in profile_lines:
            if self._is_likely_name(line):
                profile['full_name'] = line.strip()
                break
    
        # Extract email
        email_match = re.search(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b', all_text)
        if email_match:
            profile['email'] = email_match.group()
    
        # Extract phone
        phone_patterns = [
            r'\+?\d{1,3}[-.\s]?\d{3,4}[-.\s]?\d{3,4}[-.\s]?\d{3,4}',
            r'\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}',
        ]
        for pattern in phone_patterns:
            phone_match = re.search(pattern, all_text)
            if phone_match:
                # Clean up the phone number
                phone = re.sub(r'[^\d+]', '', phone_match.group())
                if len(phone) >= 10:
                    profile['phone'] = phone_match.group().strip()
                    break
    
        # Extract location
        for line in profile_lines:
            if self._is_likely_location(line):
                profile['location'] = line.strip()
                break
    
        # Extract social links
        social_links = {}
        linkedin_match = re.search(r'linkedin\.com/in/[\w-]+', all_text, re.IGNORECASE)
        if linkedin_match:
            social_links['linkedin_url'] = f"https://{linkedin_match.group()}"
    
        github_match = re.search(r'github\.com/[\w-]+', all_text, re.IGNORECASE)
        if github_match:
            social_links['github_url'] = f"https://{github_match.group()}"
    
        if social_links:
            profile['social_links'] = social_links
    
        return profile
    
    def _is_likely_name(self, line: str) -> bool:
        line = line.strip()
        if not line or any(indicator in line.lower() for indicator in ['@', 'http', 'www', '.com', 'linkedin', 'github', 'phone', 'email']) or re.search(r'\d', line):
            return False
        words = line.split()
        if 2 <= len(words) <= 4 and all(word.replace('.', '').isalpha() for word in words):
            return True
        return False

    def _is_likely_location(self, line: str) -> bool:
        location_patterns = [
            r'[A-Z][a-zA-Z\s]+,\s*[A-Z]{2,}',
            r'[A-Z][a-zA-Z\s]+,\s*[A-Z][a-zA-Z\s]+',
        ]
        for pattern in location_patterns:
            if re.search(pattern, line):
                return True
        return False
    
    def _extract_work_experiences_openresume(self, experience_lines: List[str]) -> List[Dict[str, Any]]:
        """Extract work experiences using improved OpenResume methodology"""
        experiences = []
        subsections = self._divide_experience_subsections_improved(experience_lines)
    
        for subsection in subsections:
            experience = {
                'role': '',
                'company': '',
                'start_date': '',
                'end_date': None,
                'location': '',
                'description': ''
            }
            
            description_lines = []
            
            for line in subsection:
                line = line.strip()
                if not line:
                    continue
                
                # Check for bullet points first to separate descriptions
                if line.startswith(('•', '-', '*')):
                    description_lines.append(line.lstrip('•-* ').strip())
                    continue
    
                # Heuristic to find dates on the same line as company/role
                date_match = re.search(r'(\w+\s+\d{4}|\d{4})\s*[-–]\s*(\w+\s+\d{4}|\d{4}|present|current)', line, re.IGNORECASE)
                if date_match:
                    start_part, end_part = date_match.groups()
                    experience['start_date'] = start_part.strip()
                    if end_part and end_part.lower() not in ['present', 'current']:
                        experience['end_date'] = end_part.strip()
                    else:
                        experience['end_date'] = None
    
                    # Clean the line of the date and location to get the company/role
                    cleaned_line = re.sub(r'(\w+\s+\d{4}|\d{4})\s*[-–]\s*(\w+\s+\d{4}|\d{4}|present|current)', '', line, flags=re.IGNORECASE).strip()
                    
                    # Split the cleaned line by common delimiters for role and company
                    parts = re.split(r'[,|•·]', cleaned_line)
                    if len(parts) >= 2:
                        experience['company'] = parts[0].strip()
                        experience['role'] = parts[1].strip()
                    elif parts:
                        # Fallback to scoring to guess which is which
                        company_score = self._score_company_line(parts[0])
                        role_score = self._score_role_line(parts[0])
                        if company_score > role_score:
                            experience['company'] = parts[0].strip()
                        else:
                            experience['role'] = parts[0].strip()
                else:
                    # If no dates, try to infer company and role from non-bullet lines
                    if not experience['company']:
                        company_score = self._score_company_line(line)
                        role_score = self._score_role_line(line)
                        if company_score > role_score:
                            experience['company'] = line.strip()
                        else:
                            experience['role'] = line.strip()
                    elif not experience['role']:
                        experience['role'] = line.strip()
    
            if description_lines:
                experience['description'] = ' • '.join(description_lines)
    
            if experience['company'] or experience['role']:
                experiences.append(experience)
    
        return experiences

    def _divide_experience_subsections_improved(self, lines: List[str]) -> List[List[str]]:
        """Improved subsection division for experiences, projects, etc."""
        subsections = []
        current_subsection = []
        for i, line in enumerate(lines):
            line = line.strip()
            if not line:
                continue
            
            should_start_new = False
            # Start new subsection if:
            # 1. We're past the first line and find a line with a date range
            # 2. We find a line that looks like a title/header (not bullet, not too long)
            # and we already have some content in the current subsection.
            if i > 0 and self._contains_date_range(line):
                should_start_new = True
            elif len(current_subsection) > 1 and not line.startswith(('•', '-', '*')) and len(line.split()) <= 10:
                should_start_new = True
    
            if should_start_new and current_subsection:
                subsections.append(current_subsection)
                current_subsection = [line]
            else:
                current_subsection.append(line)
    
        if current_subsection:
            subsections.append(current_subsection)
    
        return subsections

    def _divide_experience_subsections(self, lines: List[str]) -> List[List[str]]:
        # Keeping this old method but renamed as the "improved" one is now the main one
        return self._divide_experience_subsections_improved(lines)

    def _contains_date_range(self, line: str) -> bool:
        date_patterns = [
            r'\w+\s+\d{4}\s*[-–]\s*\w+\s+\d{4}',
            r'\w+\s+\d{4}\s*[-–]\s*(present|current)',
            r'\d{4}\s*[-–]\s*\d{4}',
            r'\d{4}\s*[-–]\s*(present|current)',
        ]
        for pattern in date_patterns:
            if re.search(pattern, line, re.IGNORECASE):
                return True
        return False

    def _extract_date_range_from_line(self, line: str) -> Dict[str, str]:
        patterns = [
            r'(\w+\s+\d{4})\s*[-–]\s*(\w+\s+\d{4})',
            r'(\w+\s+\d{4})\s*[-–]\s*(present|current)',
            r'(\d{4})\s*[-–]\s*(\d{4})',
            r'(\d{4})\s*[-–]\s*(present|current)',
        ]
        for pattern in patterns:
            match = re.search(pattern, line, re.IGNORECASE)
            if match:
                start_date = match.group(1)
                end_date = match.group(2) if len(match.groups()) > 1 and match.group(2).lower() not in ['present', 'current'] else None
                return {'start': start_date, 'end': end_date}
        return {}

    def _is_likely_company(self, line: str) -> bool:
        company_indicators = ['inc', 'corp', 'ltd', 'llc', 'group', 'company', 'lab', 'laboratory', 'systems', 'technologies']
        line_lower = line.lower()
        return any(indicator in line_lower for indicator in company_indicators)
    
    def _extract_education_openresume(self, education_lines: List[str]) -> List[Dict[str, Any]]:
        """Extract education using improved OpenResume methodology"""
        educations = []
        subsections = self._divide_education_subsections(education_lines)
    
        for subsection in subsections:
            education = {
                'school_name': '',
                'degree': '',
                'field_of_study': '',
                'gpa': '',
                'start_year': '',
                'end_year': ''
            }
    
            # Combine all lines in the subsection for parsing
            all_text = ' '.join(subsection)
    
            # First, extract dates and GPA as they are often separate
            dates = self._extract_date_range_from_line(all_text)
            if dates:
                start_year = re.search(r'\d{4}', dates.get('start', ''))
                end_year = re.search(r'\d{4}', dates.get('end', '')) if dates.get('end') else None
                education['start_year'] = start_year.group() if start_year else ''
                education['end_year'] = end_year.group() if end_year else ''
    
            gpa = self._extract_gpa(all_text)
            if gpa:
                education['gpa'] = gpa
    
            # Remove date and GPA strings from the text to isolate school/degree
            cleaned_text = all_text
            for date_str in [dates.get('start', ''), dates.get('end', '')]:
                if date_str:
                    cleaned_text = cleaned_text.replace(date_str, '').strip()
            if gpa:
                cleaned_text = re.sub(r'\(?gpa[:\s]*' + re.escape(gpa) + r'\)?', '', cleaned_text, flags=re.IGNORECASE).strip()
    
            # Now, process the cleaned text to extract school and degree
            for line in subsection:
                line = line.strip()
                if self._is_likely_school(line) and not education['school_name']:
                    education['school_name'] = line.strip()
                elif self._contains_degree(line) and not education['degree']:
                    degree_info = self._extract_degree_and_field(line)
                    education['degree'] = degree_info.get('degree', '')
                    education['field_of_study'] = degree_info.get('field', '')
    
            # Fallback if school/degree not found
            if not education['school_name'] and not education['degree']:
                # Try to extract from the cleaned text if not found in single lines
                parts = re.split(r'\s{2,}', cleaned_text.strip())
                if len(parts) >= 2:
                    education['school_name'] = parts[0].strip()
                    education['degree'] = parts[1].strip()
                elif parts:
                    # Very simple fallback
                    degree_info = self._extract_degree_and_field(parts[0])
                    if degree_info['degree']:
                        education['degree'] = degree_info['degree']
                        education['field_of_study'] = degree_info['field']
    
            if education['school_name'] or education['degree']:
                educations.append(education)
    
        return educations

    def _divide_education_subsections(self, lines: List[str]) -> List[List[str]]:
        """Divide education lines into subsections"""
        subsections = []
        current_subsection = []
        for line in lines:
            if self._is_likely_school(line) and current_subsection:
                subsections.append(current_subsection)
                current_subsection = [line]
            else:
                current_subsection.append(line)
        if current_subsection:
            subsections.append(current_subsection)
        return subsections
    
    def _is_likely_school(self, line: str) -> bool:
        school_keywords = ['university', 'college', 'institute', 'school', 'academy']
        line_lower = line.lower()
        return any(keyword in line_lower for keyword in school_keywords)

    def _contains_degree(self, line: str) -> bool:
        degree_patterns = [
            r'b\.?tech', r'bachelor', r'b\.?s\.?', r'b\.?a\.?',
            r'm\.?tech', r'master', r'm\.?s\.?', r'm\.?a\.?', r'mba',
            r'ph\.?d', r'doctorate', r'associate', r'diploma'
        ]
        line_lower = line.lower()
        return any(re.search(pattern, line_lower) for pattern in degree_patterns)

    def _extract_degree_and_field(self, line: str) -> Dict[str, str]:
        result = {'degree': '', 'field': ''}
        degree_mapping = {
            r'b\.?tech|bachelor.*tech': "Bachelor's Degree",
            r'bachelor|b\.?s\.?|b\.?a\.?': "Bachelor's Degree",
            r'm\.?tech|master.*tech': "Master's Degree",
            r'master|m\.?s\.?|m\.?a\.?': "Master's Degree",
            r'mba': "Master's Degree",
            r'ph\.?d|doctorate': "PhD",
            r'associate': "Associate Degree",
            r'diploma|class\s+12': "High School Diploma"
        }
        line_lower = line.lower()
        for pattern, degree_name in degree_mapping.items():
            if re.search(pattern, line_lower):
                result['degree'] = degree_name
                break
        field_match = re.search(r'in\s+([^(]+)', line, re.IGNORECASE)
        if field_match:
            result['field'] = field_match.group(1).strip()
        return result
    
    def _contains_gpa(self, line: str) -> bool:
        gpa_patterns = [
            r'gpa[:\s]*\d+\.?\d*',
            r'cgpa[:\s]*\d+\.?\d*',
            r'percentage[:\s]*\d+',
            r'\(\d+\.?\d*\)',
        ]
        line_lower = line.lower()
        return any(re.search(pattern, line_lower) for pattern in gpa_patterns)
    
    def _extract_gpa(self, line: str) -> str:
        gpa_patterns = [
            r'gpa[:\s]*(\d+\.?\d*)',
            r'cgpa[:\s]*(\d+\.?\d*)',
            r'percentage[:\s]*(\d+)',
            r'\((\d+\.?\d*)\)',
        ]
        line_lower = line.lower()
        for pattern in gpa_patterns:
            match = re.search(pattern, line_lower)
            if match:
                return match.group(1)
        return ''
    
    def _extract_projects_openresume(self, project_lines: List[str]) -> List[Dict[str, Any]]:
        """Extract projects using improved OpenResume methodology"""
        projects = []
        print(f"DEBUG: Processing {len(project_lines)} project lines")
        subsections = self._divide_project_subsections(project_lines)
        print(f"DEBUG: Found {len(subsections)} project subsections")
    
        for i, subsection in enumerate(subsections):
            print(f"DEBUG: Processing subsection {i+1} with {len(subsection)} lines")
            project = {
                'name': '',
                'technologies': [],
                'start_month': '',
                'start_year': '',
                'end_month': '',
                'end_year': '',
                'ongoing': False,
                'link': '',
                'description': ''
            }
            description_lines = []
            name_candidates = []
    
            for line in subsection:
                line = line.strip()
                if not line:
                    continue
                if line.startswith(('•', '-', '*')):
                    clean_desc = line.lstrip('•-* ').strip()
                    if clean_desc:
                        description_lines.append(clean_desc)
                elif 'github' in line.lower() or 'view on github' in line.lower():
                    if not project['name']:
                        project_name = line.replace('View on GitHub', '').replace('view on github', '').strip()
                        if project_name:
                            project['name'] = project_name
                    link_match = re.search(r'https?://[^\s]+', line)
                    if link_match:
                        project['link'] = link_match.group()
                    else:
                        project['link'] = 'https://github.com'
                elif not project['name'] and not self._contains_date_range(line):
                    clean_name = line.replace('View on GitHub', '').replace('| Amazon App Store', '').strip()
                    if clean_name:
                        project['name'] = clean_name
    
            all_text = ' '.join(description_lines + [project['name']]).lower()
            tech_keywords = [
                'react', 'node', 'python', 'java', 'javascript', 'android', 'ios', 'kotlin',
                'firebase', 'mysql', 'mongodb', 'docker', 'aws', 'git', 'html', 'css',
                'camerax', 'ml kit', 'tesseract', 'coil', 'firestore', 'room', 'coroutines',
                'maps sdk', 'psutil', 'opencv', 'pandas', 'numpy', 'flask', 'django',
                'tensorflow', 'pytorch', 'gpt-2', 'bert', 'fasttext', 'glove', 'apriori'
            ]
            found_technologies = [tech.title() for tech in tech_keywords if tech in all_text]
            project['technologies'] = found_technologies[:10]
            if description_lines:
                project['description'] = ' • '.join(description_lines)
            if project['name'] and project['name'] not in ['Achievements', '1', 'Projects']:
                projects.append(project)
                print(f"DEBUG: Added project '{project['name']}' with {len(project['technologies'])} technologies")
            else:
                print(f"DEBUG: Skipped project with name '{project['name']}'")
        print(f"DEBUG: Total projects extracted: {len(projects)}")
        return projects

    def _divide_project_subsections(self, lines: List[str]) -> List[List[str]]:
        """Divide project lines into subsections with improved logic"""
        subsections = []
        current_subsection = []
        for i, line in enumerate(lines):
            line = line.strip()
            if not line:
                continue
            should_start_new = False
            if current_subsection:
                if (not line.startswith(('•', '-', '*')) and len(line.split()) <= 10 and not self._contains_date_range(line) and len(current_subsection) > 2):
                    should_start_new = True
                elif ('view on github' in line.lower() or 'github' in line.lower() and len(current_subsection) > 1):
                    should_start_new = True
            if should_start_new:
                subsections.append(current_subsection)
                current_subsection = [line]
            else:
                current_subsection.append(line)
        if current_subsection:
            subsections.append(current_subsection)
        return subsections
    
    def _extract_skills_openresume(self, skills_lines: List[str]) -> List[str]:
        """Extract skills using OpenResume methodology"""
        skills = []
        for line in skills_lines:
            clean_line = line.lstrip('•-* ').strip()
            line_skills = re.split(r'[,;|•·:]', clean_line)
            for skill in line_skills:
                skill = skill.strip()
                if skill and len(skill) < 50 and not skill.endswith(':'):
                    if skill.lower() not in ['programming', 'core cs', 'web & backend', 'databases & cloud', 'ai/ml']:
                        skills.append(skill)
        return skills[:20]

    def _extract_text_from_file(self, file_content: str, filename: str) -> str:
        """Extract text from different file formats"""
        try:
            if self._is_base64(file_content):
                binary_content = base64.b64decode(file_content)
            else:
                binary_content = file_content.encode('utf-8')
            
            filename_lower = filename.lower()
            
            if filename_lower.endswith('.pdf') and PDF_AVAILABLE:
                return self._extract_text_from_pdf(binary_content)
            elif filename_lower.endswith('.docx') and PDF_AVAILABLE:
                return self._extract_text_from_docx(binary_content)
            elif filename_lower.endswith('.txt'):
                return binary_content.decode('utf-8', errors='ignore')
            else:
                return binary_content.decode('utf-8', errors='ignore')
                
        except Exception as e:
            print(f"Error extracting text from file: {e}")
            try:
                if self._is_base64(file_content):
                    return base64.b64decode(file_content).decode('utf-8', errors='ignore')
                else:
                    return file_content
            except:
                return ""
    
    def _extract_text_from_pdf(self, binary_content: bytes) -> str:
        """Extract text from PDF"""
        try:
            pdf_file = io.BytesIO(binary_content)
            pdf_reader = PyPDF2.PdfReader(pdf_file)
            text = ""
            for page in pdf_reader.pages:
                text += page.extract_text() + "\n"
            return text
        except Exception as e:
            print(f"Error extracting text from PDF: {e}")
            return ""

    def _extract_text_from_docx(self, binary_content: bytes) -> str:
        """Extract text from DOCX"""
        try:
            docx_file = io.BytesIO(binary_content)
            doc = Document(docx_file)
            text = ""
            for paragraph in doc.paragraphs:
                text += paragraph.text + "\n"
            return text
        except Exception as e:
            print(f"Error extracting text from DOCX: {e}")
            return ""

    def _is_base64(self, content: str) -> bool:
        """Check if content is base64 encoded"""
        try:
            base64.b64decode(content)
            return True
        except:
            return False

    def _get_empty_profile(self) -> Dict[str, Any]:
        """Return empty profile structure"""
        return {
            "full_name": "",
            "email": "",
            "phone": "",
            "location": "",
            "bio": "",
            "current_role": "",
            "current_company": "",
            "industry": "",
            "career_level": "entry",
            "years_of_experience": 0,
            "skills": [],
            "languages": [],
            "certifications": [],
            "education": {
                "highest_education": "",
                "field_of_study": "",
                "university": "",
                "graduation_year": None
            },
            "experiences": [],
            "social_links": {
                "linkedin_url": "",
                "github_url": "",
                "portfolio_url": ""
            }
        }