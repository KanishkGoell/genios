import React, { useState, useEffect } from 'react'
import { User, MapPin, Mail, Phone, Plus, X, Edit2, Save, Trash2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { users } from '@/services/api'
import LoadingSpinner from '@/components/LoadingSpinner'

const ProfilePage: React.FC = () => {
  const { user, updateUser } = useAuth()
  const [loading, setLoading] = useState(false)
  const [editingProfile, setEditingProfile] = useState(false)
  const [editingExperiences, setEditingExperiences] = useState(false)
  const [editingProjects, setEditingProjects] = useState(false)
  const [editingEducation, setEditingEducation] = useState(false)
  
  // Profile form state
  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    location: user?.location || '',
    phone: user?.phone || '',
    skills: user?.skills || [],
    languages: user?.languages || [],
    desired_salary_min: user?.desired_salary_min || '',
    desired_salary_max: user?.desired_salary_max || '',
    salary_currency: user?.salary_currency || 'USD',
    remote_preference: user?.remote_preference || '',
    linkedin_url: user?.linkedin_url || '',
    github_url: user?.github_url || '',
    portfolio_url: user?.portfolio_url || ''
  })

  // Update form when user data changes
  React.useEffect(() => {
    if (user) {
      setProfileForm({
        full_name: user.full_name || '',
        location: user.location || '',
        phone: user.phone || '',
        skills: user.skills || [],
        languages: user.languages || [],
        desired_salary_min: user.desired_salary_min || '',
        desired_salary_max: user.desired_salary_max || '',
        salary_currency: user.salary_currency || 'USD',
        remote_preference: user.remote_preference || '',
        linkedin_url: user.linkedin_url || '',
        github_url: user.github_url || '',
        portfolio_url: user.portfolio_url || ''
      })
      setExperiencesForm(user.experiences || [])
      setProjectsForm(user.projects || [])
      setEducationForm(user.education || [])
    }
  }, [user])
  
  // Section form states
  const [experiencesForm, setExperiencesForm] = useState(user?.experiences || [])
  const [projectsForm, setProjectsForm] = useState(user?.projects || [])
  const [educationForm, setEducationForm] = useState(user?.education || [])
  
  // Input states
  const [skillInput, setSkillInput] = useState('')
  const [languageInput, setLanguageInput] = useState({ name: '', proficiency: 'Intermediate' })

  // Get current data
  const experiences = user?.experiences || []
  const projects = user?.projects || []
  const education = user?.education || []

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    
    try {
      const updatedUser = await users.updateProfile(profileForm)
      updateUser(updatedUser)
      setEditingProfile(false)
    } catch (error) {
      console.error('Failed to update profile:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleExperiencesSubmit = async () => {
    setLoading(true)
    try {
      const updatedUser = await users.updateProfile({ experiences: experiencesForm })
      updateUser(updatedUser)
      setEditingExperiences(false)
    } catch (error) {
      console.error('Failed to update experiences:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleProjectsSubmit = async () => {
    setLoading(true)
    try {
      const updatedUser = await users.updateProfile({ projects: projectsForm })
      updateUser(updatedUser)
      setEditingProjects(false)
    } catch (error) {
      console.error('Failed to update projects:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleEducationSubmit = async () => {
    setLoading(true)
    try {
      const updatedUser = await users.updateProfile({ education: educationForm })
      updateUser(updatedUser)
      setEditingEducation(false)
    } catch (error) {
      console.error('Failed to update education:', error)
    } finally {
      setLoading(false)
    }
  }

  // Skills management
  const addSkill = () => {
    if (skillInput.trim() && !profileForm.skills.includes(skillInput.trim())) {
      setProfileForm(prev => ({
        ...prev,
        skills: [...prev.skills, skillInput.trim()]
      }))
      setSkillInput('')
    }
  }

  const removeSkill = (skill: string) => {
    setProfileForm(prev => ({
      ...prev,
      skills: prev.skills.filter(s => s !== skill)
    }))
  }

  // Languages management
  const addLanguage = () => {
    if (languageInput.name.trim() && !profileForm.languages.some(l => l.name === languageInput.name.trim())) {
      setProfileForm(prev => ({
        ...prev,
        languages: [...prev.languages, { name: languageInput.name.trim(), proficiency: languageInput.proficiency }]
      }))
      setLanguageInput({ name: '', proficiency: 'Intermediate' })
    }
  }

  const removeLanguage = (languageName: string) => {
    setProfileForm(prev => ({
      ...prev,
      languages: prev.languages.filter(l => l.name !== languageName)
    }))
  }

  // Experience management
  const addExperience = () => {
    const newExp = {
      role: '',
      company: '',
      start_month: '',
      start_year: '',
      end_month: '',
      end_year: '',
      currently_working: false,
      location: '',
      description: ''
    }
    setExperiencesForm([...experiencesForm, newExp])
  }

  const updateExperience = (index: number, field: string, value: any) => {
    const updated = [...experiencesForm]
    updated[index] = { ...updated[index], [field]: value }
    setExperiencesForm(updated)
  }

  const removeExperience = (index: number) => {
    setExperiencesForm(experiencesForm.filter((_, i) => i !== index))
  }

  // Project management
  const addProject = () => {
    const newProject = {
      name: '',
      start_month: '',
      start_year: '',
      end_month: '',
      end_year: '',
      ongoing: false,
      technologies: [],
      description: '',
      link: ''
    }
    setProjectsForm([...projectsForm, newProject])
  }

  const updateProject = (index: number, field: string, value: any) => {
    const updated = [...projectsForm]
    updated[index] = { ...updated[index], [field]: value }
    setProjectsForm(updated)
  }

  const removeProject = (index: number) => {
    setProjectsForm(projectsForm.filter((_, i) => i !== index))
  }

  // Education management
  const addEducation = () => {
    const newEdu = {
      degree: '',
      field_of_study: '',
      school_name: '',
      start_year: '',
      end_year: '',
      gpa: ''
    }
    setEducationForm([...educationForm, newEdu])
  }

  const updateEducation = (index: number, field: string, value: any) => {
    const updated = [...educationForm]
    updated[index] = { ...updated[index], [field]: value }
    setEducationForm(updated)
  }

  const removeEducation = (index: number) => {
    setEducationForm(educationForm.filter((_, i) => i !== index))
  }



  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Profile</h1>
        <p className="text-gray-600">Manage your personal information and career details</p>
      </div>

      {/* Basic Info Card */}
      <div className="card mb-6">
        <div className="card-header flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Basic Information</h2>
          {!editingProfile ? (
            <button
              onClick={() => setEditingProfile(true)}
              className="btn-outline text-sm"
            >
              <Edit2 className="w-4 h-4 mr-1" />
              Edit
            </button>
          ) : (
            <div className="flex space-x-2">
              <button
                onClick={() => setEditingProfile(false)}
                className="btn-secondary text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleProfileSubmit}
                disabled={loading}
                className="btn-primary text-sm flex items-center"
              >
                {loading ? <LoadingSpinner size="sm" className="mr-1" /> : <Save className="w-4 h-4 mr-1" />}
                Save
              </button>
            </div>
          )}
        </div>
        
        <div className="card-body">
          {editingProfile ? (
            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    className="input"
                    value={profileForm.full_name}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, full_name: e.target.value }))}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    className="input"
                    value={profileForm.location}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, location: e.target.value }))}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    className="input"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, phone: e.target.value }))}
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Skills
                </label>
                <div className="flex space-x-2 mb-2">
                  <input
                    type="text"
                    className="input flex-1"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    placeholder="Add a skill..."
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                  />
                  <button
                    type="button"
                    onClick={addSkill}
                    className="btn-primary"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {profileForm.skills.map((skill, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-3 py-1 bg-primary-100 text-primary-800 text-sm font-medium rounded-full"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() => removeSkill(skill)}
                        className="ml-2 text-primary-600 hover:text-primary-800"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Languages
                </label>
                <div className="flex space-x-2 mb-2">
                  <input
                    type="text"
                    className="input flex-1"
                    value={languageInput.name}
                    onChange={(e) => setLanguageInput(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Language name..."
                  />
                  <select
                    className="input"
                    value={languageInput.proficiency}
                    onChange={(e) => setLanguageInput(prev => ({ ...prev, proficiency: e.target.value }))}
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                    <option value="Native">Native</option>
                  </select>
                  <button
                    type="button"
                    onClick={addLanguage}
                    className="btn-primary"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {profileForm.languages.map((lang, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-3 py-1 bg-green-100 text-green-800 text-sm font-medium rounded-full"
                    >
                      {lang.name} ({lang.proficiency})
                      <button
                        type="button"
                        onClick={() => removeLanguage(lang.name)}
                        className="ml-2 text-green-600 hover:text-green-800"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Min Salary
                  </label>
                  <input
                    type="number"
                    className="input"
                    value={profileForm.desired_salary_min}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, desired_salary_min: e.target.value }))}
                    placeholder="50000"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Max Salary
                  </label>
                  <input
                    type="number"
                    className="input"
                    value={profileForm.desired_salary_max}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, desired_salary_max: e.target.value }))}
                    placeholder="80000"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Currency
                  </label>
                  <select
                    className="input"
                    value={profileForm.salary_currency}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, salary_currency: e.target.value }))}
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                    <option value="CAD">CAD</option>
                    <option value="AUD">AUD</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Remote Work Preference
                </label>
                <select
                  className="input"
                  value={profileForm.remote_preference}
                  onChange={(e) => setProfileForm(prev => ({ ...prev, remote_preference: e.target.value }))}
                >
                  <option value="">Select preference</option>
                  <option value="Remote">Remote</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="On-site">On-site</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    LinkedIn URL
                  </label>
                  <input
                    type="url"
                    className="input"
                    value={profileForm.linkedin_url}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, linkedin_url: e.target.value }))}
                    placeholder="https://linkedin.com/in/username"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    GitHub URL
                  </label>
                  <input
                    type="url"
                    className="input"
                    value={profileForm.github_url}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, github_url: e.target.value }))}
                    placeholder="https://github.com/username"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Portfolio URL
                  </label>
                  <input
                    type="url"
                    className="input"
                    value={profileForm.portfolio_url}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, portfolio_url: e.target.value }))}
                    placeholder="https://yourportfolio.com"
                  />
                </div>
              </div>
            </form>
          ) : (
            <div className="flex items-start space-x-6">
              <div className="w-20 h-20 bg-gray-300 rounded-full flex items-center justify-center">
                <User className="w-8 h-8 text-gray-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-2xl font-bold text-gray-900">
                  {user?.full_name || user?.username}
                </h3>
                <div className="mt-2 space-y-2">
                  {user?.email && (
                    <div className="flex items-center text-gray-600">
                      <Mail className="w-4 h-4 mr-2" />
                      {user.email}
                    </div>
                  )}
                  {user?.phone && (
                    <div className="flex items-center text-gray-600">
                      <Phone className="w-4 h-4 mr-2" />
                      {user.phone}
                    </div>
                  )}
                  {user?.location && (
                    <div className="flex items-center text-gray-600">
                      <MapPin className="w-4 h-4 mr-2" />
                      {user.location}
                    </div>
                  )}
                </div>

                {user?.skills && user.skills.length > 0 && (
                  <div className="mt-4">
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Skills</h4>
                    <div className="flex flex-wrap gap-2">
                      {user.skills.map((skill, index) => (
                        <span
                          key={index}
                          className="px-3 py-1 bg-gray-100 text-gray-800 text-sm rounded-full"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                
                {user?.languages && user.languages.length > 0 && (
                  <div className="mt-4">
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Languages</h4>
                    <div className="flex flex-wrap gap-2">
                      {user.languages.map((lang, index) => (
                        <span
                          key={index}
                          className="px-3 py-1 bg-green-100 text-green-800 text-sm rounded-full"
                        >
                          {lang.name} ({lang.proficiency})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                
                {(user?.desired_salary_min || user?.desired_salary_max) && (
                  <div className="mt-4">
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Salary Expectations</h4>
                    <p className="text-gray-700">
                      {user.desired_salary_min && user.desired_salary_max 
                        ? `${user.salary_currency} ${user.desired_salary_min.toLocaleString()} - ${user.desired_salary_max.toLocaleString()}`
                        : user.desired_salary_min 
                        ? `From ${user.salary_currency} ${user.desired_salary_min.toLocaleString()}`
                        : `Up to ${user.salary_currency} ${user.desired_salary_max?.toLocaleString()}`
                      }
                      {user.remote_preference && ` • ${user.remote_preference} work`}
                    </p>
                  </div>
                )}
                
                {(user?.linkedin_url || user?.github_url || user?.portfolio_url) && (
                  <div className="mt-4">
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Links</h4>
                    <div className="flex flex-wrap gap-3">
                      {user.linkedin_url && (
                        <a
                          href={user.linkedin_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-800 text-sm"
                        >
                          LinkedIn →
                        </a>
                      )}
                      {user.github_url && (
                        <a
                          href={user.github_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-gray-600 hover:text-gray-800 text-sm"
                        >
                          GitHub →
                        </a>
                      )}
                      {user.portfolio_url && (
                        <a
                          href={user.portfolio_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-purple-600 hover:text-purple-800 text-sm"
                        >
                          Portfolio →
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Experience Section */}
      <div className="card mb-6">
        <div className="card-header flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Work Experience</h2>
          {!editingExperiences ? (
            <button
              onClick={() => {
                setEditingExperiences(true)
                setExperiencesForm([...experiences])
              }}
              className="btn-outline text-sm"
            >
              <Edit2 className="w-4 h-4 mr-1" />
              Edit
            </button>
          ) : (
            <div className="flex space-x-2">
              <button
                onClick={() => setEditingExperiences(false)}
                className="btn-secondary text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleExperiencesSubmit}
                disabled={loading}
                className="btn-primary text-sm flex items-center"
              >
                {loading ? <LoadingSpinner size="sm" className="mr-1" /> : <Save className="w-4 h-4 mr-1" />}
                Save
              </button>
            </div>
          )}
        </div>
        
        <div className="card-body">
          {editingExperiences ? (
            <div className="space-y-4">
              {experiencesForm.map((exp, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="text-lg font-semibold">Experience {index + 1}</h3>
                    <button
                      onClick={() => removeExperience(index)}
                      className="text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                      <input
                        type="text"
                        className="input"
                        value={exp.role}
                        onChange={(e) => updateExperience(index, 'role', e.target.value)}
                        placeholder="Software Engineer"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Company</label>
                      <input
                        type="text"
                        className="input"
                        value={exp.company}
                        onChange={(e) => updateExperience(index, 'company', e.target.value)}
                        placeholder="Company Name"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Start Month</label>
                      <input
                        type="text"
                        className="input"
                        value={exp.start_month}
                        onChange={(e) => updateExperience(index, 'start_month', e.target.value)}
                        placeholder="January"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Start Year</label>
                      <input
                        type="text"
                        className="input"
                        value={exp.start_year}
                        onChange={(e) => updateExperience(index, 'start_year', e.target.value)}
                        placeholder="2023"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">End Month</label>
                      <input
                        type="text"
                        className="input"
                        value={exp.end_month}
                        onChange={(e) => updateExperience(index, 'end_month', e.target.value)}
                        placeholder="December"
                        disabled={exp.currently_working}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">End Year</label>
                      <input
                        type="text"
                        className="input"
                        value={exp.end_year}
                        onChange={(e) => updateExperience(index, 'end_year', e.target.value)}
                        placeholder="2024"
                        disabled={exp.currently_working}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="flex items-center">
                        <input
                          type="checkbox"
                          checked={exp.currently_working}
                          onChange={(e) => updateExperience(index, 'currently_working', e.target.checked)}
                          className="mr-2"
                        />
                        Currently working here
                      </label>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                      <input
                        type="text"
                        className="input"
                        value={exp.location}
                        onChange={(e) => updateExperience(index, 'location', e.target.value)}
                        placeholder="San Francisco, CA"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                      <textarea
                        className="input"
                        rows={3}
                        value={exp.description}
                        onChange={(e) => updateExperience(index, 'description', e.target.value)}
                        placeholder="Describe your role and achievements..."
                      />
                    </div>
                  </div>
                </div>
              ))}
              
              <button
                onClick={addExperience}
                className="btn-outline w-full flex items-center justify-center"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Experience
              </button>
            </div>
          ) : (
            <>
              {experiences.length > 0 ? (
                <div className="space-y-4">
                  {experiences.map((exp, index) => (
                    <div key={index} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-900">
                          {exp.role}
                        </h3>
                        <p className="text-primary-600 font-medium">{exp.company}</p>
                        <p className="text-sm text-gray-500">
                          {exp.start_month} {exp.start_year} - {exp.currently_working ? 'Present' : `${exp.end_month} ${exp.end_year}`}
                          {exp.location && ` • ${exp.location}`}
                        </p>
                        {exp.description && (
                          <p className="mt-2 text-gray-700">{exp.description}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-500">No work experience added yet</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Projects Section */}
      <div className="card mb-6">
        <div className="card-header flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Projects</h2>
          {!editingProjects ? (
            <button
              onClick={() => {
                setEditingProjects(true)
                setProjectsForm([...projects])
              }}
              className="btn-outline text-sm"
            >
              <Edit2 className="w-4 h-4 mr-1" />
              Edit
            </button>
          ) : (
            <div className="flex space-x-2">
              <button
                onClick={() => setEditingProjects(false)}
                className="btn-secondary text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleProjectsSubmit}
                disabled={loading}
                className="btn-primary text-sm flex items-center"
              >
                {loading ? <LoadingSpinner size="sm" className="mr-1" /> : <Save className="w-4 h-4 mr-1" />}
                Save
              </button>
            </div>
          )}
        </div>
        
        <div className="card-body">
          {editingProjects ? (
            <div className="space-y-4">
              {projectsForm.map((project, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="text-lg font-semibold">Project {index + 1}</h3>
                    <button
                      onClick={() => removeProject(index)}
                      className="text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Project Name</label>
                      <input
                        type="text"
                        className="input"
                        value={project.name}
                        onChange={(e) => updateProject(index, 'name', e.target.value)}
                        placeholder="My Awesome Project"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Start Month</label>
                      <input
                        type="text"
                        className="input"
                        value={project.start_month}
                        onChange={(e) => updateProject(index, 'start_month', e.target.value)}
                        placeholder="January"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Start Year</label>
                      <input
                        type="text"
                        className="input"
                        value={project.start_year}
                        onChange={(e) => updateProject(index, 'start_year', e.target.value)}
                        placeholder="2023"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">End Month</label>
                      <input
                        type="text"
                        className="input"
                        value={project.end_month}
                        onChange={(e) => updateProject(index, 'end_month', e.target.value)}
                        placeholder="December"
                        disabled={project.ongoing}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">End Year</label>
                      <input
                        type="text"
                        className="input"
                        value={project.end_year}
                        onChange={(e) => updateProject(index, 'end_year', e.target.value)}
                        placeholder="2024"
                        disabled={project.ongoing}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="flex items-center">
                        <input
                          type="checkbox"
                          checked={project.ongoing}
                          onChange={(e) => updateProject(index, 'ongoing', e.target.checked)}
                          className="mr-2"
                        />
                        Ongoing project
                      </label>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Technologies (comma-separated)</label>
                      <input
                        type="text"
                        className="input"
                        value={Array.isArray(project.technologies) ? project.technologies.join(', ') : ''}
                        onChange={(e) => updateProject(index, 'technologies', e.target.value.split(',').map(t => t.trim()).filter(t => t))}
                        placeholder="React, Node.js, MongoDB"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Project Link</label>
                      <input
                        type="url"
                        className="input"
                        value={project.link}
                        onChange={(e) => updateProject(index, 'link', e.target.value)}
                        placeholder="https://github.com/username/project"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                      <textarea
                        className="input"
                        rows={3}
                        value={project.description}
                        onChange={(e) => updateProject(index, 'description', e.target.value)}
                        placeholder="Describe your project and what you accomplished..."
                      />
                    </div>
                  </div>
                </div>
              ))}
              
              <button
                onClick={addProject}
                className="btn-outline w-full flex items-center justify-center"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Project
              </button>
            </div>
          ) : (
            <>
              {projects.length > 0 ? (
                <div className="space-y-4">
                  {projects.map((project, index) => (
                    <div key={index} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-900">
                          {project.name}
                        </h3>
                        <p className="text-sm text-gray-500">
                          {project.start_month} {project.start_year} - {project.ongoing ? 'Ongoing' : `${project.end_month} ${project.end_year}`}
                        </p>
                        {project.technologies && project.technologies.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {project.technologies.map((tech, techIndex) => (
                              <span
                                key={techIndex}
                                className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full"
                              >
                                {tech}
                              </span>
                            ))}
                          </div>
                        )}
                        {project.description && (
                          <p className="mt-2 text-gray-700">{project.description}</p>
                        )}
                        {project.link && (
                          <a
                            href={project.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-block text-primary-600 hover:text-primary-800 text-sm"
                          >
                            View Project →
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-500">No projects added yet</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Education Section */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Education</h2>
          {!editingEducation ? (
            <button
              onClick={() => {
                setEditingEducation(true)
                setEducationForm([...education])
              }}
              className="btn-outline text-sm"
            >
              <Edit2 className="w-4 h-4 mr-1" />
              Edit
            </button>
          ) : (
            <div className="flex space-x-2">
              <button
                onClick={() => setEditingEducation(false)}
                className="btn-secondary text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleEducationSubmit}
                disabled={loading}
                className="btn-primary text-sm flex items-center"
              >
                {loading ? <LoadingSpinner size="sm" className="mr-1" /> : <Save className="w-4 h-4 mr-1" />}
                Save
              </button>
            </div>
          )}
        </div>
        
        <div className="card-body">
          {editingEducation ? (
            <div className="space-y-4">
              {educationForm.map((edu, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="text-lg font-semibold">Education {index + 1}</h3>
                    <button
                      onClick={() => removeEducation(index)}
                      className="text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Degree</label>
                      <input
                        type="text"
                        className="input"
                        value={edu.degree}
                        onChange={(e) => updateEducation(index, 'degree', e.target.value)}
                        placeholder="Bachelor's Degree"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Field of Study</label>
                      <input
                        type="text"
                        className="input"
                        value={edu.field_of_study}
                        onChange={(e) => updateEducation(index, 'field_of_study', e.target.value)}
                        placeholder="Computer Science"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">School Name</label>
                      <input
                        type="text"
                        className="input"
                        value={edu.school_name}
                        onChange={(e) => updateEducation(index, 'school_name', e.target.value)}
                        placeholder="University Name"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Start Year</label>
                      <input
                        type="text"
                        className="input"
                        value={edu.start_year}
                        onChange={(e) => updateEducation(index, 'start_year', e.target.value)}
                        placeholder="2020"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">End Year</label>
                      <input
                        type="text"
                        className="input"
                        value={edu.end_year}
                        onChange={(e) => updateEducation(index, 'end_year', e.target.value)}
                        placeholder="2024"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">GPA (optional)</label>
                      <input
                        type="text"
                        className="input"
                        value={edu.gpa}
                        onChange={(e) => updateEducation(index, 'gpa', e.target.value)}
                        placeholder="3.8"
                      />
                    </div>
                  </div>
                </div>
              ))}
              
              <button
                onClick={addEducation}
                className="btn-outline w-full flex items-center justify-center"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Education
              </button>
            </div>
          ) : (
            <>
              {education.length > 0 ? (
                <div className="space-y-4">
                  {education.map((edu, index) => (
                    <div key={index} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-900">
                          {edu.degree} in {edu.field_of_study}
                        </h3>
                        <p className="text-primary-600 font-medium">{edu.school_name}</p>
                        <p className="text-sm text-gray-500">
                          {edu.start_year} - {edu.end_year || 'Present'}
                          {edu.gpa && ` • GPA: ${edu.gpa}`}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-500">No education added yet</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default ProfilePage