export interface Language {
  name: string
  proficiency: 'native' | 'fluent' | 'conversational' | 'basic'
}

export interface Experience {
  role: string
  company: string
  start_month: string
  start_year: string
  end_month?: string
  end_year?: string
  currently_working: boolean
  location: string
  description: string
}

export interface Project {
  name: string
  technologies: string[]
  start_month: string
  start_year: string
  end_month?: string
  end_year?: string
  ongoing: boolean
  link?: string
  description: string
}

export interface Education {
  school_name: string
  degree: string
  field_of_study: string
  gpa?: string
  start_year: string
  end_year?: string
}

export interface SalaryPreferences {
  desired_salary_min?: number
  desired_salary_max?: number
  salary_currency: string
  remote_preference?: 'remote' | 'hybrid' | 'onsite' | 'flexible'
}

export interface SocialLinks {
  linkedin_url?: string
  github_url?: string
  portfolio_url?: string
}

export interface User {
  id: number
  email: string
  username: string
  full_name?: string
  location?: string
  phone?: string
  experiences: Experience[]
  projects: Project[]
  education: Education[]
  skills: string[]
  languages: Language[]
  desired_salary_min?: number
  desired_salary_max?: number
  salary_currency: string
  remote_preference?: string
  linkedin_url?: string
  github_url?: string
  portfolio_url?: string
  profile_completed: boolean
  onboarding_step: number
  is_active: boolean
  created_at: string
}

export interface OnboardingData {
  step: number
  data: Record<string, any>
}

export interface ParsedResume {
  full_name: string
  email: string
  phone: string
  location: string
  experiences: Experience[]
  projects: Project[]
  education: Education[]
  skills: string[]
  languages: Language[]
  social_links: SocialLinks
}

export interface ExperienceDB {
  id: number
  user_id: number
  company: string
  role: string
  start_date: string
  end_date?: string
  location?: string
  description?: string
  created_at: string
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp?: string
}

export interface ChatResponse {
  message: string
  suggestions?: string[]
  metadata?: Record<string, any>
}

export interface ResumeTemplate {
  id: string
  name: string
  seniority: string
  role: string
  years_range: string
  description: string
}

export interface ResumeData {
  doc_type: string
  role: string
  status: string
  description: string
  layout: any
  content: {
    header: {
      name: string
      location: string
      email: string
      phone: string
      links: Array<{ type: string; url: string }>
    }
    summary: string
    experience: Experience[]
    projects: Project[]
    education: Education[]
    skills: {
      primary: string[]
      others: string[]
    }
  }
  sources: {
    exemplar_id: string
    profile_items_used: number
  }
  generated_at: string
}