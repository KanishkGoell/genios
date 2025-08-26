import axios from 'axios'
import { User, ExperienceDB, ChatMessage, ChatResponse, OnboardingData, ParsedResume } from '@/types'

// Helper function to convert file to base64
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.readAsDataURL(file)
    reader.onload = () => {
      const result = reader.result as string
      // Remove data:*/*;base64, prefix
      const base64 = result.split(',')[1]
      resolve(base64)
    }
    reader.onerror = error => reject(error)
  })
}

const api = axios.create({
  baseURL: '/api',
})

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Auth
export const auth = {
  register: async (data: { email: string; username: string; password: string; full_name?: string }) => {
    const response = await api.post('/auth/register', data)
    return response.data
  },
  
  login: async (data: { username: string; password: string }) => {
    const response = await api.post('/auth/login-json', data)
    return response.data
  },
  
  parseResume: async (file: File): Promise<ParsedResume> => {
    const base64 = await fileToBase64(file)
    const response = await api.post('/auth/parse-resume', {
      filename: file.name,
      content: base64
    })
    return response.data
  },
  
  completeOnboarding: async (data: OnboardingData) => {
    const response = await api.post('/auth/complete-onboarding', data)
    return response.data
  },
}

// Users
export const users = {
  getMe: async (): Promise<User> => {
    const response = await api.get('/users/me')
    return response.data
  },
  
  updateProfile: async (data: Partial<User>) => {
    const response = await api.put('/users/me', data)
    return response.data
  },
  
  getExperiences: async (): Promise<ExperienceDB[]> => {
    const response = await api.get('/users/me/experiences')
    return response.data
  },
  
  addExperience: async (data: Omit<ExperienceDB, 'id' | 'user_id' | 'created_at'>) => {
    const response = await api.post('/users/me/experiences', data)
    return response.data
  },
  
  deleteExperience: async (id: number) => {
    await api.delete(`/users/me/experiences/${id}`)
  },
}

// Chat
export const chat = {
  send: async (message: string, history: ChatMessage[] = []): Promise<ChatResponse> => {
    const response = await api.post('/chat/', { message, history })
    return response.data
  },
  
  sendStream: async (
    message: string, 
    history: ChatMessage[] = [],
    onChunk: (chunk: string) => void,
    onComplete: (fullResponse: string, suggestions: string[], metadata?: any) => void,
    onError: (error: string) => void,
    profile?: Partial<User>
  ) => {
    const token = localStorage.getItem('token')
    
    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({ message, history, profile })
      })
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      const reader = response.body?.getReader()
      if (!reader) {
        throw new Error('No response body')
      }
      
      const decoder = new TextDecoder()
      let fullResponse = ''
      let suggestions: string[] = []
      
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        
        const chunk = decoder.decode(value)
        const lines = chunk.split('\n')
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              
              switch (data.type) {
                case 'start':
                  suggestions = data.suggestions || []
                  break
                case 'chunk':
                  fullResponse += data.content
                  onChunk(data.content)
                  break
                case 'end':
                  const metadata = {
                    tool_used: data.tool_used,
                    resume_data: data.resume_data,
                    pdf_filename: data.pdf_filename,
                    success: data.success
                  }
                  onComplete(fullResponse, suggestions, metadata)
                  return
                case 'error':
                  onError(data.message)
                  return
              }
            } catch (error) {
              console.error('Error parsing SSE data:', error)
            }
          }
        }
      }
    } catch (error) {
      console.error('Stream error:', error)
      onError('Connection error occurred')
    }
  }
}

// Resume
export const resume = {
  generate: async (data: { job_description: string; target_role?: string }) => {
    const response = await api.post('/resume/generate', data)
    return response.data
  },
  
  getTemplates: async () => {
    const response = await api.get('/resume/templates')
    return response.data
  },
  
  preview: async (data: { job_description: string; target_role?: string }) => {
    const response = await api.post('/resume/preview', data)
    return response.data
  }
}