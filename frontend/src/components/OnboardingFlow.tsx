import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { auth } from '@/services/api'
import { ParsedResume, Language, Experience, Project, Education, OnboardingData } from '@/types'
import LoadingSpinner from './LoadingSpinner'
import { Plus, X, Edit2, Check } from 'lucide-react'

interface OnboardingFlowProps {
  onComplete: () => void
}

const OnboardingFlow: React.FC<OnboardingFlowProps> = ({ onComplete }) => {
  const navigate = useNavigate()
  const [currentStep, setCurrentStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    // Basic Info
    full_name: '',
    location: '',
    phone: '',
    
    // Education
    education: [] as Education[],
    
    // Experiences
    experiences: [] as Experience[],
    
    // Projects
    projects: [] as Project[],
    
    // Skills & Languages
    skills: [] as string[],
    languages: [] as Language[],
    
    // Salary & Preferences
    desired_salary_min: '',
    desired_salary_max: '',
    salary_currency: 'USD',
    remote_preference: 'flexible' as const,
    
    // Social Links
    linkedin_url: '',
    github_url: '',
    portfolio_url: ''
  })

  const [parseSuccess, setParseSuccess] = useState(false)
  const [parseError, setParseError] = useState('')
  const [completionError, setCompletionError] = useState('')

  const handleResumeUpload = async (file: File) => {
    setLoading(true)
    setParseError('')
    setParseSuccess(false)
    
    try {
      const parsed = await auth.parseResume(file)
      
      // Pre-fill form with parsed data
      const updatedData = {
        ...formData,
        full_name: parsed.full_name || formData.full_name,
        location: parsed.location || formData.location,
        phone: parsed.phone || formData.phone,
        experiences: parsed.experiences.length > 0 ? parsed.experiences : formData.experiences,
        projects: parsed.projects.length > 0 ? parsed.projects : formData.projects,
        education: parsed.education.length > 0 ? parsed.education : formData.education,
        skills: parsed.skills.length > 0 ? parsed.skills : formData.skills,
        languages: parsed.languages.length > 0 ? parsed.languages : formData.languages,
        linkedin_url: parsed.social_links?.linkedin_url || formData.linkedin_url,
        github_url: parsed.social_links?.github_url || formData.github_url,
        portfolio_url: parsed.social_links?.portfolio_url || formData.portfolio_url
      }
      
      setFormData(updatedData)
      setParseSuccess(true)
      
      // Auto-advance to next step after successful parse
      setTimeout(() => {
        setCurrentStep(2)
      }, 1500)
      
    } catch (error) {
      console.error('Resume parsing failed:', error)
      setParseError('Failed to parse resume. You can still continue manually.')
    } finally {
      setLoading(false)
    }
  }

  const handleNext = async () => {
    if (currentStep < 7) {
      setCurrentStep(prev => prev + 1)
    } else {
      await completeOnboarding()
    }
  }

  const handleSkip = () => {
    if (currentStep < 7) {
      setCurrentStep(prev => prev + 1)
    } else {
      completeOnboarding()
    }
  }

  const completeOnboarding = async () => {
    setLoading(true)
    setCompletionError('')
    try {
      const onboardingData: OnboardingData = {
        step: 7,
        data: {
          basic_info: {
            full_name: formData.full_name,
            location: formData.location,
            phone: formData.phone
          },
          education: formData.education,
          experiences: formData.experiences,
          projects: formData.projects,
          skills: formData.skills,
          languages: formData.languages,
          salary_preferences: {
            desired_salary_min: formData.desired_salary_min ? parseFloat(formData.desired_salary_min) : undefined,
            desired_salary_max: formData.desired_salary_max ? parseFloat(formData.desired_salary_max) : undefined,
            salary_currency: formData.salary_currency,
            remote_preference: formData.remote_preference
          },
          social_links: {
            linkedin_url: formData.linkedin_url,
            github_url: formData.github_url,
            portfolio_url: formData.portfolio_url
          }
        }
      }
      
      await auth.completeOnboarding(onboardingData)
      onComplete()
    } catch (error: any) {
      console.error('Onboarding completion failed:', error)
      setCompletionError(error.response?.data?.detail || 'Failed to complete onboarding. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return <ResumeUploadStep 
          onUpload={handleResumeUpload} 
          loading={loading} 
          parseSuccess={parseSuccess}
          parseError={parseError}
        />
      case 2:
        return <BasicInfoStep formData={formData} setFormData={setFormData} />
      case 3:
        return <EducationStep formData={formData} setFormData={setFormData} />
      case 4:
        return <ExperienceStep formData={formData} setFormData={setFormData} />
      case 5:
        return <ProjectsStep formData={formData} setFormData={setFormData} />
      case 6:
        return <SkillsStep formData={formData} setFormData={setFormData} />
      case 7:
        return <PreferencesStep formData={formData} setFormData={setFormData} />
      default:
        return null
    }
  }

  const stepTitles = [
    'Resume Upload',
    'Basic Information', 
    'Education',
    'Work Experience',
    'Projects',
    'Skills & Languages',
    'Preferences'
  ]

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">
              {stepTitles[currentStep - 1]} - Step {currentStep} of 7
            </span>
            <span className="text-sm text-gray-500">{Math.round((currentStep / 7) * 100)}% Complete</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(currentStep / 7) * 100}%` }}
            />
          </div>
        </div>

        {/* Step Content */}
        <div className="bg-white rounded-lg shadow-sm p-8">
          {renderStep()}
          
          {/* Error Display */}
          {completionError && (
            <div className="mt-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
              {completionError}
            </div>
          )}
          
          {/* Navigation */}
          <div className="flex justify-between mt-8">
            <button
              onClick={() => setCurrentStep(prev => Math.max(1, prev - 1))}
              disabled={currentStep === 1}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 disabled:opacity-50"
            >
              Back
            </button>
            
            <div className="flex gap-3">
              {currentStep > 1 && (
                <button
                  onClick={handleSkip}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800"
                >
                  Skip
                </button>
              )}
              
              <button
                onClick={handleNext}
                disabled={loading}
                className="btn-primary flex items-center"
              >
                {loading ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    {currentStep === 7 ? 'Completing...' : 'Processing...'}
                  </>
                ) : (
                  currentStep === 7 ? 'Complete Setup' : 'Next'
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// Resume Upload Step
const ResumeUploadStep: React.FC<{ 
  onUpload: (file: File) => void; 
  loading: boolean;
  parseSuccess: boolean;
  parseError: string;
}> = ({ onUpload, loading, parseSuccess, parseError }) => {
  const [dragActive, setDragActive] = useState(false)
  const [uploadedFile, setUploadedFile] = useState<string>('')

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0]
      setUploadedFile(file.name)
      onUpload(file)
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      setUploadedFile(file.name)
      onUpload(file)
    }
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-4">Upload Your Resume</h2>
      <p className="text-gray-600 mb-6">
        Upload your resume to auto-fill your profile, or skip this step to fill it manually.
      </p>
      
      <div
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          parseSuccess ? 'border-green-400 bg-green-50' :
          parseError ? 'border-red-400 bg-red-50' :
          dragActive ? 'border-blue-400 bg-blue-50' : 'border-gray-300 hover:border-gray-400'
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        {loading ? (
          <div className="flex flex-col items-center">
            <LoadingSpinner size="lg" className="mb-4" />
            <p className="text-gray-600">Parsing your resume...</p>
            {uploadedFile && (
              <p className="text-sm text-gray-500 mt-2">Processing: {uploadedFile}</p>
            )}
          </div>
        ) : parseSuccess ? (
          <div className="flex flex-col items-center">
            <div className="mb-4">
              <svg className="mx-auto h-12 w-12 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-lg font-medium text-green-900 mb-2">Resume parsed successfully!</p>
            <p className="text-green-700 mb-4">Your information has been extracted and will auto-fill the next steps.</p>
            <p className="text-sm text-green-600">Proceeding to next step...</p>
          </div>
        ) : parseError ? (
          <div className="flex flex-col items-center">
            <div className="mb-4">
              <svg className="mx-auto h-12 w-12 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-lg font-medium text-red-900 mb-2">Parsing failed</p>
            <p className="text-red-700 mb-4">{parseError}</p>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.txt"
              onChange={handleFileSelect}
              className="hidden"
              id="resume-upload-retry"
            />
            <label htmlFor="resume-upload-retry" className="btn-primary cursor-pointer">
              Try Another File
            </label>
          </div>
        ) : (
          <>
            <div className="mb-4">
              <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48">
                <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <p className="text-lg font-medium text-gray-900 mb-2">Upload your resume</p>
            <p className="text-gray-600 mb-4">Drag and drop your resume here, or click to browse</p>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.txt"
              onChange={handleFileSelect}
              className="hidden"
              id="resume-upload"
            />
            <label htmlFor="resume-upload" className="btn-primary cursor-pointer">
              Choose File
            </label>
            <p className="text-sm text-gray-500 mt-2">Supports PDF, DOC, DOCX, TXT files</p>
          </>
        )}
      </div>
      
      {/* Show parsing preview */}
      {parseSuccess && (
        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <h4 className="font-medium text-blue-900 mb-2">Preview of extracted information:</h4>
          <div className="text-sm text-blue-800 space-y-1">
            <p>• Personal details and contact information</p>
            <p>• Work experience and job history</p>
            <p>• Education background</p>
            <p>• Skills and technologies</p>
            <p>• Social profiles (LinkedIn, GitHub)</p>
          </div>
          <p className="text-xs text-blue-600 mt-2">You can review and edit all information in the following steps.</p>
        </div>
      )}
    </div>
  )
}

export default OnboardingFlow

// Basic Info Step
const BasicInfoStep: React.FC<{ formData: any; setFormData: any }> = ({ formData, setFormData }) => {
  const handleChange = (field: string, value: string) => {
    setFormData((prev: any) => ({ ...prev, [field]: value }))
  }

  const hasAutoFilledData = formData.full_name || formData.location || formData.phone

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-4">Basic Information</h2>
      <p className="text-gray-600 mb-6">Tell us a bit about yourself</p>
      
      {hasAutoFilledData && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-center mb-2">
            <svg className="w-5 h-5 text-green-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-sm font-medium text-green-800">Information auto-filled from your resume</p>
          </div>
          <p className="text-xs text-green-700">Please review and update as needed.</p>
        </div>
      )}
      
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
          <input
            type="text"
            value={formData.full_name}
            onChange={(e) => handleChange('full_name', e.target.value)}
            className={`input w-full ${formData.full_name ? 'bg-green-50 border-green-300' : ''}`}
            placeholder="Enter your full name"
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
          <input
            type="text"
            value={formData.location}
            onChange={(e) => handleChange('location', e.target.value)}
            className={`input w-full ${formData.location ? 'bg-green-50 border-green-300' : ''}`}
            placeholder="City, State/Country"
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
          <input
            type="tel"
            value={formData.phone}
            onChange={(e) => handleChange('phone', e.target.value)}
            className={`input w-full ${formData.phone ? 'bg-green-50 border-green-300' : ''}`}
            placeholder="+1 (555) 123-4567"
          />
        </div>
      </div>
    </div>
  )
}

// Education Step
const EducationStep: React.FC<{ formData: any; setFormData: any }> = ({ formData, setFormData }) => {
  const [newEducation, setNewEducation] = useState<Education>({
    school_name: '',
    degree: '',
    field_of_study: '',
    gpa: '',
    start_year: '',
    end_year: ''
  })
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editingEducation, setEditingEducation] = useState<Education | null>(null)

  const degrees = [
    'High School Diploma',
    'Associate Degree',
    'Bachelor\'s Degree',
    'Master\'s Degree',
    'PhD',
    'Professional Degree',
    'Certificate',
    'Other'
  ]

  const addEducation = () => {
    if (newEducation.school_name && newEducation.degree && newEducation.field_of_study && newEducation.start_year) {
      setFormData((prev: any) => ({
        ...prev,
        education: [...prev.education, newEducation]
      }))
      setNewEducation({
        school_name: '',
        degree: '',
        field_of_study: '',
        gpa: '',
        start_year: '',
        end_year: ''
      })
    }
  }

  const removeEducation = (index: number) => {
    setFormData((prev: any) => ({
      ...prev,
      education: prev.education.filter((_: any, i: number) => i !== index)
    }))
  }

  const startEditEducation = (index: number) => {
    setEditingIndex(index)
    setEditingEducation({ ...formData.education[index] })
  }

  const saveEditEducation = () => {
    if (editingIndex !== null && editingEducation) {
      const updatedEducation = [...formData.education]
      updatedEducation[editingIndex] = editingEducation
      setFormData((prev: any) => ({
        ...prev,
        education: updatedEducation
      }))
      setEditingIndex(null)
      setEditingEducation(null)
    }
  }

  const cancelEditEducation = () => {
    setEditingIndex(null)
    setEditingEducation(null)
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-4">Education</h2>
      <p className="text-gray-600 mb-6">Add your educational background</p>
      
      {/* Existing Education */}
      {formData.education.length > 0 && (
        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-3">Your Education</h3>
          <div className="space-y-3">
            {formData.education.map((edu: Education, index: number) => (
              <div key={index} className="p-4 bg-gray-50 rounded-lg">
                {editingIndex === index ? (
                  // Edit mode
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">School Name</label>
                        <input
                          type="text"
                          value={editingEducation?.school_name || ''}
                          onChange={(e) => setEditingEducation(prev => prev ? { ...prev, school_name: e.target.value } : null)}
                          className="input w-full"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Degree</label>
                        <select
                          value={editingEducation?.degree || ''}
                          onChange={(e) => setEditingEducation(prev => prev ? { ...prev, degree: e.target.value } : null)}
                          className="input w-full"
                        >
                          <option value="">Select Degree</option>
                          {degrees.map(degree => (
                            <option key={degree} value={degree}>{degree}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Field of Study</label>
                        <input
                          type="text"
                          value={editingEducation?.field_of_study || ''}
                          onChange={(e) => setEditingEducation(prev => prev ? { ...prev, field_of_study: e.target.value } : null)}
                          className="input w-full"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">GPA</label>
                        <input
                          type="text"
                          value={editingEducation?.gpa || ''}
                          onChange={(e) => setEditingEducation(prev => prev ? { ...prev, gpa: e.target.value } : null)}
                          className="input w-full"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Start Year</label>
                        <input
                          type="text"
                          value={editingEducation?.start_year || ''}
                          onChange={(e) => setEditingEducation(prev => prev ? { ...prev, start_year: e.target.value } : null)}
                          className="input w-full"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">End Year</label>
                        <input
                          type="text"
                          value={editingEducation?.end_year || ''}
                          onChange={(e) => setEditingEducation(prev => prev ? { ...prev, end_year: e.target.value } : null)}
                          className="input w-full"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={saveEditEducation}
                        className="flex items-center px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700"
                      >
                        <Check className="w-4 h-4 mr-1" />
                        Save
                      </button>
                      <button
                        onClick={cancelEditEducation}
                        className="flex items-center px-3 py-1 bg-gray-600 text-white rounded hover:bg-gray-700"
                      >
                        <X className="w-4 h-4 mr-1" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  // View mode
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">{edu.degree} in {edu.field_of_study}</h4>
                      <p className="text-sm text-gray-600">{edu.school_name}</p>
                      <p className="text-sm text-gray-500">
                        {edu.start_year} - {edu.end_year || 'Present'}
                        {edu.gpa && ` • GPA: ${edu.gpa}`}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => startEditEducation(index)}
                        className="text-blue-600 hover:text-blue-800"
                        title="Edit education"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => removeEducation(index)}
                        className="text-red-600 hover:text-red-800"
                        title="Remove education"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add New Education */}
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Add Education</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">School Name *</label>
            <input
              type="text"
              value={newEducation.school_name}
              onChange={(e) => setNewEducation(prev => ({ ...prev, school_name: e.target.value }))}
              className="input w-full"
              placeholder="University of Example"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Degree *</label>
            <select
              value={newEducation.degree}
              onChange={(e) => setNewEducation(prev => ({ ...prev, degree: e.target.value }))}
              className="input w-full"
            >
              <option value="">Select Degree</option>
              {degrees.map(degree => (
                <option key={degree} value={degree}>{degree}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Field of Study *</label>
            <input
              type="text"
              value={newEducation.field_of_study}
              onChange={(e) => setNewEducation(prev => ({ ...prev, field_of_study: e.target.value }))}
              className="input w-full"
              placeholder="Computer Science"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">GPA</label>
            <input
              type="text"
              value={newEducation.gpa}
              onChange={(e) => setNewEducation(prev => ({ ...prev, gpa: e.target.value }))}
              className="input w-full"
              placeholder="3.8"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start Year *</label>
            <input
              type="text"
              value={newEducation.start_year}
              onChange={(e) => setNewEducation(prev => ({ ...prev, start_year: e.target.value }))}
              className="input w-full"
              placeholder="2020"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">End Year</label>
            <input
              type="text"
              value={newEducation.end_year}
              onChange={(e) => setNewEducation(prev => ({ ...prev, end_year: e.target.value }))}
              className="input w-full"
              placeholder="2024 (leave empty if ongoing)"
            />
          </div>
        </div>
        
        <button
          onClick={addEducation}
          className="mt-4 flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Education
        </button>
      </div>
    </div>
  )
}

// Experience Step
const ExperienceStep: React.FC<{ formData: any; setFormData: any }> = ({ formData, setFormData }) => {
  const [newExperience, setNewExperience] = useState<Experience>({
    role: '',
    company: '',
    start_month: '',
    start_year: '',
    end_month: '',
    end_year: '',
    currently_working: false,
    location: '',
    description: ''
  })
  const [editingExpIndex, setEditingExpIndex] = useState<number | null>(null)
  const [editingExperience, setEditingExperience] = useState<Experience | null>(null)

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  const addExperience = () => {
    if (newExperience.role && newExperience.company && newExperience.start_month && 
        newExperience.start_year && newExperience.location && newExperience.description) {
      setFormData((prev: any) => ({
        ...prev,
        experiences: [...prev.experiences, newExperience]
      }))
      setNewExperience({
        role: '',
        company: '',
        start_month: '',
        start_year: '',
        end_month: '',
        end_year: '',
        currently_working: false,
        location: '',
        description: ''
      })
    }
  }

  const removeExperience = (index: number) => {
    setFormData((prev: any) => ({
      ...prev,
      experiences: prev.experiences.filter((_: any, i: number) => i !== index)
    }))
  }

  const startEditExperience = (index: number) => {
    setEditingExpIndex(index)
    setEditingExperience({ ...formData.experiences[index] })
  }

  const saveEditExperience = () => {
    if (editingExpIndex !== null && editingExperience) {
      const updatedExperiences = [...formData.experiences]
      updatedExperiences[editingExpIndex] = editingExperience
      setFormData((prev: any) => ({
        ...prev,
        experiences: updatedExperiences
      }))
      setEditingExpIndex(null)
      setEditingExperience(null)
    }
  }

  const cancelEditExperience = () => {
    setEditingExpIndex(null)
    setEditingExperience(null)
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-4">Work Experience</h2>
      <p className="text-gray-600 mb-6">Add your work experience</p>
      
      {/* Existing Experiences */}
      {formData.experiences.length > 0 && (
        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-3">Your Experience</h3>
          <div className="space-y-3">
            {formData.experiences.map((exp: Experience, index: number) => (
              <div key={index} className="p-4 bg-gray-50 rounded-lg">
                {editingExpIndex === index ? (
                  // Edit mode
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                        <input
                          type="text"
                          value={editingExperience?.role || ''}
                          onChange={(e) => setEditingExperience(prev => prev ? { ...prev, role: e.target.value } : null)}
                          className="input w-full"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Company</label>
                        <input
                          type="text"
                          value={editingExperience?.company || ''}
                          onChange={(e) => setEditingExperience(prev => prev ? { ...prev, company: e.target.value } : null)}
                          className="input w-full"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                      <input
                        type="text"
                        value={editingExperience?.location || ''}
                        onChange={(e) => setEditingExperience(prev => prev ? { ...prev, location: e.target.value } : null)}
                        className="input w-full"
                      />
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Start Month</label>
                        <select
                          value={editingExperience?.start_month || ''}
                          onChange={(e) => setEditingExperience(prev => prev ? { ...prev, start_month: e.target.value } : null)}
                          className="input w-full"
                        >
                          <option value="">Select Month</option>
                          {months.map(month => (
                            <option key={month} value={month}>{month}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Start Year</label>
                        <input
                          type="text"
                          value={editingExperience?.start_year || ''}
                          onChange={(e) => setEditingExperience(prev => prev ? { ...prev, start_year: e.target.value } : null)}
                          className="input w-full"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">End Month</label>
                        <select
                          value={editingExperience?.end_month || ''}
                          onChange={(e) => setEditingExperience(prev => prev ? { ...prev, end_month: e.target.value } : null)}
                          className="input w-full"
                          disabled={editingExperience?.currently_working}
                        >
                          <option value="">Select Month</option>
                          {months.map(month => (
                            <option key={month} value={month}>{month}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">End Year</label>
                        <input
                          type="text"
                          value={editingExperience?.end_year || ''}
                          onChange={(e) => setEditingExperience(prev => prev ? { ...prev, end_year: e.target.value } : null)}
                          className="input w-full"
                          disabled={editingExperience?.currently_working}
                        />
                      </div>
                    </div>
                    
                    <div className="flex items-center">
                      <input
                        type="checkbox"
                        id={`currently_working_edit_${index}`}
                        checked={editingExperience?.currently_working || false}
                        onChange={(e) => setEditingExperience(prev => prev ? { 
                          ...prev, 
                          currently_working: e.target.checked,
                          end_month: e.target.checked ? '' : prev.end_month,
                          end_year: e.target.checked ? '' : prev.end_year
                        } : null)}
                        className="mr-2"
                      />
                      <label htmlFor={`currently_working_edit_${index}`} className="text-sm text-gray-700">
                        I currently work here
                      </label>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                      <textarea
                        value={editingExperience?.description || ''}
                        onChange={(e) => setEditingExperience(prev => prev ? { ...prev, description: e.target.value } : null)}
                        className="input w-full h-24 resize-none"
                      />
                    </div>
                    
                    <div className="flex gap-2">
                      <button
                        onClick={saveEditExperience}
                        className="flex items-center px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700"
                      >
                        <Check className="w-4 h-4 mr-1" />
                        Save
                      </button>
                      <button
                        onClick={cancelEditExperience}
                        className="flex items-center px-3 py-1 bg-gray-600 text-white rounded hover:bg-gray-700"
                      >
                        <X className="w-4 h-4 mr-1" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  // View mode
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-medium">{exp.role}</h4>
                      <p className="text-sm text-gray-600">{exp.company} • {exp.location}</p>
                      <p className="text-sm text-gray-500">
                        {exp.start_month} {exp.start_year} - {exp.currently_working ? 'Present' : `${exp.end_month} ${exp.end_year}`}
                      </p>
                      <p className="text-sm text-gray-700 mt-1">{exp.description}</p>
                    </div>
                    <div className="flex gap-2 ml-4">
                      <button
                        onClick={() => startEditExperience(index)}
                        className="text-blue-600 hover:text-blue-800"
                        title="Edit experience"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => removeExperience(index)}
                        className="text-red-600 hover:text-red-800"
                        title="Remove experience"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add New Experience */}
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Add Experience</h3>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role *</label>
              <input
                type="text"
                value={newExperience.role}
                onChange={(e) => setNewExperience(prev => ({ ...prev, role: e.target.value }))}
                className="input w-full"
                placeholder="Software Engineer"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Company *</label>
              <input
                type="text"
                value={newExperience.company}
                onChange={(e) => setNewExperience(prev => ({ ...prev, company: e.target.value }))}
                className="input w-full"
                placeholder="Tech Corp"
              />
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Location *</label>
            <input
              type="text"
              value={newExperience.location}
              onChange={(e) => setNewExperience(prev => ({ ...prev, location: e.target.value }))}
              className="input w-full"
              placeholder="San Francisco, CA"
            />
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Month *</label>
              <select
                value={newExperience.start_month}
                onChange={(e) => setNewExperience(prev => ({ ...prev, start_month: e.target.value }))}
                className="input w-full"
              >
                <option value="">Select Month</option>
                {months.map(month => (
                  <option key={month} value={month}>{month}</option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Year *</label>
              <input
                type="text"
                value={newExperience.start_year}
                onChange={(e) => setNewExperience(prev => ({ ...prev, start_year: e.target.value }))}
                className="input w-full"
                placeholder="2023"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Month</label>
              <select
                value={newExperience.end_month}
                onChange={(e) => setNewExperience(prev => ({ ...prev, end_month: e.target.value }))}
                className="input w-full"
                disabled={newExperience.currently_working}
              >
                <option value="">Select Month</option>
                {months.map(month => (
                  <option key={month} value={month}>{month}</option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Year</label>
              <input
                type="text"
                value={newExperience.end_year}
                onChange={(e) => setNewExperience(prev => ({ ...prev, end_year: e.target.value }))}
                className="input w-full"
                placeholder="2024"
                disabled={newExperience.currently_working}
              />
            </div>
          </div>
          
          <div className="flex items-center">
            <input
              type="checkbox"
              id="currently_working"
              checked={newExperience.currently_working}
              onChange={(e) => setNewExperience(prev => ({ 
                ...prev, 
                currently_working: e.target.checked,
                end_month: e.target.checked ? '' : prev.end_month,
                end_year: e.target.checked ? '' : prev.end_year
              }))}
              className="mr-2"
            />
            <label htmlFor="currently_working" className="text-sm text-gray-700">
              I currently work here
            </label>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
            <textarea
              value={newExperience.description}
              onChange={(e) => setNewExperience(prev => ({ ...prev, description: e.target.value }))}
              className="input w-full h-24 resize-none"
              placeholder="Describe your responsibilities and achievements..."
            />
          </div>
        </div>
        
        <button
          onClick={addExperience}
          className="mt-4 flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Experience
        </button>
      </div>
    </div>
  )
}

// Projects Step
const ProjectsStep: React.FC<{ formData: any; setFormData: any }> = ({ formData, setFormData }) => {
  const [newProject, setNewProject] = useState<Project>({
    name: '',
    technologies: [],
    start_month: '',
    start_year: '',
    end_month: '',
    end_year: '',
    ongoing: false,
    link: '',
    description: ''
  })
  const [newTech, setNewTech] = useState('')
  const [editingProjectIndex, setEditingProjectIndex] = useState<number | null>(null)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [editingTech, setEditingTech] = useState('')

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  const addTechnology = () => {
    if (newTech.trim() && !newProject.technologies.includes(newTech.trim())) {
      setNewProject(prev => ({
        ...prev,
        technologies: [...prev.technologies, newTech.trim()]
      }))
      setNewTech('')
    }
  }

  const removeTechnology = (tech: string) => {
    setNewProject(prev => ({
      ...prev,
      technologies: prev.technologies.filter(t => t !== tech)
    }))
  }

  const addProject = () => {
    if (newProject.name && newProject.technologies.length > 0 && newProject.start_month && 
        newProject.start_year && newProject.description) {
      setFormData((prev: any) => ({
        ...prev,
        projects: [...prev.projects, newProject]
      }))
      setNewProject({
        name: '',
        technologies: [],
        start_month: '',
        start_year: '',
        end_month: '',
        end_year: '',
        ongoing: false,
        link: '',
        description: ''
      })
    }
  }

  const removeProject = (index: number) => {
    setFormData((prev: any) => ({
      ...prev,
      projects: prev.projects.filter((_: any, i: number) => i !== index)
    }))
  }

  const startEditProject = (index: number) => {
    setEditingProjectIndex(index)
    setEditingProject({ ...formData.projects[index] })
  }

  const saveEditProject = () => {
    if (editingProjectIndex !== null && editingProject) {
      const updatedProjects = [...formData.projects]
      updatedProjects[editingProjectIndex] = editingProject
      setFormData((prev: any) => ({
        ...prev,
        projects: updatedProjects
      }))
      setEditingProjectIndex(null)
      setEditingProject(null)
    }
  }

  const cancelEditProject = () => {
    setEditingProjectIndex(null)
    setEditingProject(null)
  }

  const addEditingTechnology = () => {
    if (editingTech.trim() && editingProject && !editingProject.technologies.includes(editingTech.trim())) {
      setEditingProject(prev => prev ? ({
        ...prev,
        technologies: [...prev.technologies, editingTech.trim()]
      }) : null)
      setEditingTech('')
    }
  }

  const removeEditingTechnology = (tech: string) => {
    setEditingProject(prev => prev ? ({
      ...prev,
      technologies: prev.technologies.filter(t => t !== tech)
    }) : null)
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-4">Projects</h2>
      <p className="text-gray-600 mb-6">Add your personal or professional projects</p>
      
      {/* Existing Projects */}
      {formData.projects.length > 0 && (
        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-3">Your Projects</h3>
          <div className="space-y-3">
            {formData.projects.map((project: Project, index: number) => (
              <div key={index} className="p-4 bg-gray-50 rounded-lg">
                {editingProjectIndex === index ? (
                  // Edit mode
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Project Name</label>
                      <input
                        type="text"
                        value={editingProject?.name || ''}
                        onChange={(e) => setEditingProject(prev => prev ? { ...prev, name: e.target.value } : null)}
                        className="input w-full"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Technologies/Tools</label>
                      <div className="flex gap-2 mb-3">
                        <input
                          type="text"
                          value={editingTech}
                          onChange={(e) => setEditingTech(e.target.value)}
                          onKeyPress={(e) => e.key === 'Enter' && addEditingTechnology()}
                          className="input flex-1"
                          placeholder="Add technology"
                        />
                        <button 
                          type="button"
                          onClick={addEditingTechnology}
                          className="px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {editingProject?.technologies.map(tech => (
                          <span key={tech} className="flex items-center px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded">
                            {tech}
                            <button
                              onClick={() => removeEditingTechnology(tech)}
                              className="ml-1 text-blue-600 hover:text-blue-800"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Start Month</label>
                        <select
                          value={editingProject?.start_month || ''}
                          onChange={(e) => setEditingProject(prev => prev ? { ...prev, start_month: e.target.value } : null)}
                          className="input w-full"
                        >
                          <option value="">Select Month</option>
                          {months.map(month => (
                            <option key={month} value={month}>{month}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Start Year</label>
                        <input
                          type="text"
                          value={editingProject?.start_year || ''}
                          onChange={(e) => setEditingProject(prev => prev ? { ...prev, start_year: e.target.value } : null)}
                          className="input w-full"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">End Month</label>
                        <select
                          value={editingProject?.end_month || ''}
                          onChange={(e) => setEditingProject(prev => prev ? { ...prev, end_month: e.target.value } : null)}
                          className="input w-full"
                          disabled={editingProject?.ongoing}
                        >
                          <option value="">Select Month</option>
                          {months.map(month => (
                            <option key={month} value={month}>{month}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">End Year</label>
                        <input
                          type="text"
                          value={editingProject?.end_year || ''}
                          onChange={(e) => setEditingProject(prev => prev ? { ...prev, end_year: e.target.value } : null)}
                          className="input w-full"
                          disabled={editingProject?.ongoing}
                        />
                      </div>
                    </div>
                    
                    <div className="flex items-center">
                      <input
                        type="checkbox"
                        id={`ongoing_edit_${index}`}
                        checked={editingProject?.ongoing || false}
                        onChange={(e) => setEditingProject(prev => prev ? { 
                          ...prev, 
                          ongoing: e.target.checked,
                          end_month: e.target.checked ? '' : prev.end_month,
                          end_year: e.target.checked ? '' : prev.end_year
                        } : null)}
                        className="mr-2"
                      />
                      <label htmlFor={`ongoing_edit_${index}`} className="text-sm text-gray-700">
                        This is an ongoing project
                      </label>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Project Link</label>
                      <input
                        type="url"
                        value={editingProject?.link || ''}
                        onChange={(e) => setEditingProject(prev => prev ? { ...prev, link: e.target.value } : null)}
                        className="input w-full"
                        placeholder="https://github.com/username/project"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                      <textarea
                        value={editingProject?.description || ''}
                        onChange={(e) => setEditingProject(prev => prev ? { ...prev, description: e.target.value } : null)}
                        className="input w-full h-24 resize-none"
                      />
                    </div>
                    
                    <div className="flex gap-2">
                      <button
                        onClick={saveEditProject}
                        className="flex items-center px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700"
                      >
                        <Check className="w-4 h-4 mr-1" />
                        Save
                      </button>
                      <button
                        onClick={cancelEditProject}
                        className="flex items-center px-3 py-1 bg-gray-600 text-white rounded hover:bg-gray-700"
                      >
                        <X className="w-4 h-4 mr-1" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  // View mode
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-medium">{project.name}</h4>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {project.technologies.map(tech => (
                          <span key={tech} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded">
                            {tech}
                          </span>
                        ))}
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        {project.start_month} {project.start_year} - {project.ongoing ? 'Ongoing' : `${project.end_month} ${project.end_year}`}
                      </p>
                      {project.link && (
                        <a href={project.link} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">
                          View Project
                        </a>
                      )}
                      <p className="text-sm text-gray-700 mt-1">{project.description}</p>
                    </div>
                    <div className="flex gap-2 ml-4">
                      <button
                        onClick={() => startEditProject(index)}
                        className="text-blue-600 hover:text-blue-800"
                        title="Edit project"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => removeProject(index)}
                        className="text-red-600 hover:text-red-800"
                        title="Remove project"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add New Project */}
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Add Project</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Project Name *</label>
            <input
              type="text"
              value={newProject.name}
              onChange={(e) => setNewProject(prev => ({ ...prev, name: e.target.value }))}
              className="input w-full"
              placeholder="E-commerce Website"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Technologies/Tools *</label>
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={newTech}
                onChange={(e) => setNewTech(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && addTechnology()}
                className="input flex-1"
                placeholder="Add technology (e.g., React, Python, AWS)"
              />
              <button 
                type="button"
                onClick={addTechnology} 
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {newProject.technologies.map((tech: string) => (
                <span
                  key={tech}
                  className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-blue-100 text-blue-800"
                >
                  {tech}
                  <button
                    onClick={() => removeTechnology(tech)}
                    className="ml-2 text-blue-600 hover:text-blue-800"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Month *</label>
              <select
                value={newProject.start_month}
                onChange={(e) => setNewProject(prev => ({ ...prev, start_month: e.target.value }))}
                className="input w-full"
              >
                <option value="">Select Month</option>
                {months.map(month => (
                  <option key={month} value={month}>{month}</option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Year *</label>
              <input
                type="text"
                value={newProject.start_year}
                onChange={(e) => setNewProject(prev => ({ ...prev, start_year: e.target.value }))}
                className="input w-full"
                placeholder="2023"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Month</label>
              <select
                value={newProject.end_month}
                onChange={(e) => setNewProject(prev => ({ ...prev, end_month: e.target.value }))}
                className="input w-full"
                disabled={newProject.ongoing}
              >
                <option value="">Select Month</option>
                {months.map(month => (
                  <option key={month} value={month}>{month}</option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Year</label>
              <input
                type="text"
                value={newProject.end_year}
                onChange={(e) => setNewProject(prev => ({ ...prev, end_year: e.target.value }))}
                className="input w-full"
                placeholder="2024"
                disabled={newProject.ongoing}
              />
            </div>
          </div>
          
          <div className="flex items-center">
            <input
              type="checkbox"
              id="ongoing"
              checked={newProject.ongoing}
              onChange={(e) => setNewProject(prev => ({ 
                ...prev, 
                ongoing: e.target.checked,
                end_month: e.target.checked ? '' : prev.end_month,
                end_year: e.target.checked ? '' : prev.end_year
              }))}
              className="mr-2"
            />
            <label htmlFor="ongoing" className="text-sm text-gray-700">
              This project is ongoing
            </label>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Project Link (Optional)</label>
            <input
              type="url"
              value={newProject.link}
              onChange={(e) => setNewProject(prev => ({ ...prev, link: e.target.value }))}
              className="input w-full"
              placeholder="https://github.com/username/project"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
            <textarea
              value={newProject.description}
              onChange={(e) => setNewProject(prev => ({ ...prev, description: e.target.value }))}
              className="input w-full h-24 resize-none"
              placeholder="Describe what you built and the impact it had..."
            />
          </div>
        </div>
        
        <button
          onClick={addProject}
          className="mt-4 flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Project
        </button>
      </div>
    </div>
  )
}

// Skills Step
const SkillsStep: React.FC<{ formData: any; setFormData: any }> = ({ formData, setFormData }) => {
  const [newSkill, setNewSkill] = useState('')
  const [newLanguage, setNewLanguage] = useState({ name: '', proficiency: 'conversational' as const })

  const addSkill = () => {
    if (newSkill.trim() && !formData.skills.includes(newSkill.trim())) {
      setFormData((prev: any) => ({
        ...prev,
        skills: [...prev.skills, newSkill.trim()]
      }))
      setNewSkill('')
    }
  }

  const removeSkill = (skill: string) => {
    setFormData((prev: any) => ({
      ...prev,
      skills: prev.skills.filter((s: string) => s !== skill)
    }))
  }

  const addLanguage = () => {
    if (newLanguage.name.trim()) {
      setFormData((prev: any) => ({
        ...prev,
        languages: [...prev.languages, newLanguage]
      }))
      setNewLanguage({ name: '', proficiency: 'conversational' })
    }
  }

  const removeLanguage = (index: number) => {
    setFormData((prev: any) => ({
      ...prev,
      languages: prev.languages.filter((_: any, i: number) => i !== index)
    }))
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-4">Skills & Languages</h2>
      <p className="text-gray-600 mb-6">What are your key skills and languages?</p>
      
      <div className="space-y-6">
        {/* Skills */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Technical Skills</label>
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && addSkill()}
              className="input flex-1"
              placeholder="Add a skill (e.g., JavaScript, Python, Project Management)"
            />
            <button onClick={addSkill} className="btn-primary">Add</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {formData.skills.map((skill: string) => (
              <span
                key={skill}
                className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-blue-100 text-blue-800"
              >
                {skill}
                <button
                  onClick={() => removeSkill(skill)}
                  className="ml-2 text-blue-600 hover:text-blue-800"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Languages */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Languages</label>
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              value={newLanguage.name}
              onChange={(e) => setNewLanguage(prev => ({ ...prev, name: e.target.value }))}
              className="input flex-1"
              placeholder="Language name"
            />
            <select
              value={newLanguage.proficiency}
              onChange={(e) => setNewLanguage(prev => ({ ...prev, proficiency: e.target.value as any }))}
              className="input"
            >
              <option value="basic">Basic</option>
              <option value="conversational">Conversational</option>
              <option value="fluent">Fluent</option>
              <option value="native">Native</option>
            </select>
            <button onClick={addLanguage} className="btn-primary">Add</button>
          </div>
          <div className="space-y-2">
            {formData.languages.map((lang: Language, index: number) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <span className="font-medium">{lang.name}</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600 capitalize">{lang.proficiency}</span>
                  <button
                    onClick={() => removeLanguage(index)}
                    className="text-red-600 hover:text-red-800"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// Preferences Step
const PreferencesStep: React.FC<{ formData: any; setFormData: any }> = ({ formData, setFormData }) => {
  const handleChange = (field: string, value: string | number) => {
    setFormData((prev: any) => ({ ...prev, [field]: value }))
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-4">Preferences & Links</h2>
      <p className="text-gray-600 mb-6">Tell us about your preferences and add your professional links</p>
      
      <div className="space-y-6">
        {/* Salary Preferences */}
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-3">Salary Expectations</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Minimum Salary</label>
              <input
                type="number"
                value={formData.desired_salary_min}
                onChange={(e) => handleChange('desired_salary_min', e.target.value)}
                className="input w-full"
                placeholder="50000"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Maximum Salary</label>
              <input
                type="number"
                value={formData.desired_salary_max}
                onChange={(e) => handleChange('desired_salary_max', e.target.value)}
                className="input w-full"
                placeholder="80000"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
              <select
                value={formData.salary_currency}
                onChange={(e) => handleChange('salary_currency', e.target.value)}
                className="input w-full"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="CAD">CAD</option>
                <option value="AUD">AUD</option>
              </select>
            </div>
          </div>
        </div>

        {/* Work Preferences */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Work Arrangement Preference</label>
          <select
            value={formData.remote_preference}
            onChange={(e) => handleChange('remote_preference', e.target.value)}
            className="input w-full"
          >
            <option value="flexible">Flexible</option>
            <option value="remote">Remote Only</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">On-site Only</option>
          </select>
        </div>

        {/* Social Links */}
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-3">Professional Links</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">LinkedIn Profile</label>
              <input
                type="url"
                value={formData.linkedin_url}
                onChange={(e) => handleChange('linkedin_url', e.target.value)}
                className="input w-full"
                placeholder="https://linkedin.com/in/yourprofile"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">GitHub Profile</label>
              <input
                type="url"
                value={formData.github_url}
                onChange={(e) => handleChange('github_url', e.target.value)}
                className="input w-full"
                placeholder="https://github.com/yourusername"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Portfolio Website</label>
              <input
                type="url"
                value={formData.portfolio_url}
                onChange={(e) => handleChange('portfolio_url', e.target.value)}
                className="input w-full"
                placeholder="https://yourportfolio.com"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}