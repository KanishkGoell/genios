import React, { useState, useRef, useEffect } from 'react'
import { FileText } from 'lucide-react'
import { chat } from '@/services/api'
import { useAuth } from '@/contexts/AuthContext'
import LoadingSpinner from '@/components/LoadingSpinner'

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
  resume_json?: any
  pdf_filename?: string
}

const ChatPage: React.FC = () => {
  const { user } = useAuth()
  const [messages, setMessages] = useState<Message[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [showToolsDropdown, setShowToolsDropdown] = useState(false)
  const [resumeData, setResumeData] = useState<any>(null)
  const [pdfFilename, setPdfFilename] = useState<string | null>(null)
  const [selectedTools, setSelectedTools] = useState<string[]>([])
  const selectedToolsRef = useRef<string[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const toolsDropdownRef = useRef<HTMLDivElement>(null)

  // Define available agents similar to App.tsx
  const availableAgents = [
    {
      id: 'resume_generator',
      name: '✨ Generate Resume',
      description: 'Tailor and generate a new resume.',
      icon: FileText
    }
  ]

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Debug effect to track selectedTools changes
  useEffect(() => {
    console.log('selectedTools changed:', selectedTools)
    selectedToolsRef.current = selectedTools
  }, [selectedTools])

  useEffect(() => {
    // Welcome message similar to App.tsx
    setMessages([{
      id: "welcome",
      role: 'assistant',
      content: `👋 Hi ${user?.full_name || user?.username}! I'm Mr Elite, your AI career assistant. Ask me anything, or click the '+' to use a specific tool like the Resume Generator.`,
      timestamp: new Date()
    }])
  }, [user])

  // Click outside handler for tools dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (toolsDropdownRef.current && !toolsDropdownRef.current.contains(event.target as Node)) {
        setShowToolsDropdown(false)
      }
    }

    if (showToolsDropdown) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showToolsDropdown])

  // Handle resume generation with conversation and profile context
// In ChatPage.tsx

  // Handle resume generation with conversation and profile context
  const handleGenerateResume = async () => {
    if (loading) return

    // 1. Capture the input's value before doing anything else.
    // This is optional if you want to include user's text in the chat history.
    const currentInput = inputMessage.trim()

    setLoading(true)

    // 2. Add the user's message to the chat history.
    // This makes the UI feel responsive, showing the user's last input.
    if (currentInput) {
      const userMessage: Message = {
        id: Date.now().toString(),
        role: "user",
        content: currentInput,
        timestamp: new Date()
      }
      setMessages(prev => [...prev, userMessage])
    }
    
    // 3. Now it's safe to clear the input field for the next message.
    setInputMessage("")

    // 4. Show a "thinking" message to the user.
    const thinkingMessage: Message = {
      id: "thinking_resume",
      role: "assistant",
      content: "Okay, analyzing your profile and the conversation to generate your resume...",
      timestamp: new Date()
    }
    setMessages(prev => [...prev, thinkingMessage])

    try {
      // 5. Get conversation history (excluding welcome message)
      const chatHistory = messages.slice(1).map(m => ({ role: m.role, content: m.content }))

      // 6. This is the core change: create a single, consistent tool-call message.
      // We are no longer relying on the user's text to trigger the agent.
      // The prefix `RESUME_TOOL:` is a clear signal to the backend router.
      const resumeRequestMessage = "RESUME_TOOL: generate resume";

      // 7. Initialize the streaming assistant message in the UI.
      const initialAssistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "",
        timestamp: new Date()
      }
      setMessages(prev => [...prev.filter(m => m.id !== "thinking_resume"), initialAssistantMessage])

      // 8. Send the request to the backend with the consistent message and history.
      await chat.sendStream(
        resumeRequestMessage,
        chatHistory,
        (chunk: string) => {
          if (!chunk) return
          setMessages(prev => {
            const newMessages = [...prev]
            const lastMessage = newMessages[newMessages.length - 1]
            if (lastMessage.role === 'assistant') {
              lastMessage.content += chunk
            }
            return newMessages
          })
        },
        (_fullResponse: string, suggestions: string[], metadata?: any) => {
           setSuggestions(suggestions || [])
           if (metadata?.resume_data) {
             setResumeData(metadata.resume_data)
             setMessages(prev => {
               const newMessages = [...prev]
               const lastMessage = newMessages[newMessages.length - 1]
               if (lastMessage.role === 'assistant') {
                 lastMessage.resume_json = metadata.resume_data
                 lastMessage.pdf_filename = metadata.pdf_filename
               }
               return newMessages
             })
           }
           if (metadata?.pdf_filename) {
             setPdfFilename(metadata.pdf_filename)
           }
           setLoading(false)
           // Keep the tool selected to indicate it's still active for the session if needed
           // or deselect it here if the action is considered a one-off.
        },
        (error: string) => {
          setMessages(prev => {
            const newMessages = [...prev]
            const lastMessage = newMessages[newMessages.length - 1]
            if (lastMessage.role === 'assistant') {
              lastMessage.content = error
            }
            return newMessages
          })
          setLoading(false)
        },
        user || undefined
      )
    } catch (error: any) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: `❌ Resume generation failed: ${error.message}.`,
        timestamp: new Date()
      }
      setMessages(prev => [...prev.filter(m => m.id !== "thinking_resume"), errorMessage])
      setLoading(false)
    }
  }
  // Handle regular chat
  const sendMessage = async () => {
    if (!inputMessage.trim() || loading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: inputMessage,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, userMessage])
    const currentInput = inputMessage
    setInputMessage('')
    setLoading(true)

    try {
      const chatHistory = messages.slice(1).map(m => ({ role: m.role, content: m.content }))

      // Add empty assistant message that will be updated with streaming content
      const initialAssistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: '',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, initialAssistantMessage])

      await chat.sendStream(
        currentInput,
        chatHistory,
        // onChunk - update the last message with new content
        (chunk: string) => {
          if (!chunk) return
          setMessages(prev => {
            const newMessages = [...prev]
            const lastMessage = newMessages[newMessages.length - 1]
            if (lastMessage.role === 'assistant') {
              lastMessage.content += chunk
            }
            return newMessages
          })
        },
        // onComplete - set suggestions and finish loading
        (_fullResponse: string, suggestions: string[], metadata?: any) => {
          setSuggestions(suggestions || [])
          if (metadata?.resume_data) {
            setResumeData(metadata.resume_data)
            // Update the message with resume data
            setMessages(prev => {
              const newMessages = [...prev]
              const lastMessage = newMessages[newMessages.length - 1]
              if (lastMessage.role === 'assistant') {
                lastMessage.resume_json = metadata.resume_data
                lastMessage.pdf_filename = metadata.pdf_filename
              }
              return newMessages
            })
          }
          if (metadata?.pdf_filename) {
            setPdfFilename(metadata.pdf_filename)
          }
          setLoading(false)
        },
        // onError - show error message
        (error: string) => {
          setMessages(prev => {
            const newMessages = [...prev]
            const lastMessage = newMessages[newMessages.length - 1]
            if (lastMessage.role === 'assistant') {
              lastMessage.content = error
            }
            return newMessages
          })
          setLoading(false)
        },
        undefined // No profile context for regular chat
      )
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev.slice(0, -1), errorMessage])
      setLoading(false)
    }
  }

  // Central handler similar to App.tsx
// In ChatPage.tsx
// Central handler similar to App.tsx
const handleSend = () => {
  // This is the new, definitive check
  if (!inputMessage.trim() && selectedTools.length === 0) {
    console.log('Input is empty and no tool is selected. Aborting.');
    return;
  }


  // Use ref as backup in case of state timing issues
  const toolsToCheck = selectedTools.length > 0 ? selectedTools : selectedToolsRef.current

  if (toolsToCheck.includes('resume_generator')) {
    console.log('✅ CALLING handleGenerateResume')
    handleGenerateResume()
  } else {
    console.log('❌ CALLING sendMessage (regular chat)')
    sendMessage()
  }
}

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend() // Use the central handler
    }
  }

  const handleSuggestionClick = (suggestion: string) => {
    setInputMessage(suggestion)
    setSuggestions([])
  }

  // Agent selection handlers similar to App.tsx
  const toggleAgent = (agentId: string) => {
    console.log('toggleAgent called with:', agentId)
    console.log('Current selectedTools before toggle:', selectedTools)

    setSelectedTools(prev => {
      const newTools = prev.includes(agentId)
        ? prev.filter(id => id !== agentId)
        : [...prev, agentId]
      console.log('New selectedTools after toggle:', newTools)
      return newTools
    })
    setShowToolsDropdown(false) // Hide selector after selection
  }

  // Download handlers similar to App.tsx
  const downloadJSON = (resume_json: any) => {
    const blob = new Blob([JSON.stringify(resume_json, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    const name = resume_json?.content?.header?.name?.replace(/\s+/g, "_") || "resume"
    a.href = url
    a.download = `${name}_resume.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const downloadPDF = (filename: string) => {
    const url = `/api/resume/download/${filename}`
    const a = document.createElement("a")
    a.href = url
    a.download = filename
    a.click()
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50 lg:h-screen">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Chat with Mr Elite
            </h1>
            <p className="text-gray-600">Your AI career assistant with powerful tools</p>
          </div>
          <div className="flex items-center space-x-4">
            {resumeData && (
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => downloadJSON(resumeData)}
                  className="flex items-center space-x-2 px-3 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  <span className="text-sm font-medium">JSON</span>
                </button>
                {pdfFilename && (
                  <button
                    onClick={() => downloadPDF(pdfFilename)}
                    className="flex items-center space-x-2 px-3 py-2 bg-indigo-100 text-indigo-700 rounded-lg hover:bg-indigo-200 transition-colors"
                  >
                    <FileText className="w-4 h-4" />
                    <span className="text-sm font-medium">PDF</span>
                  </button>
                )}
              </div>
            )}
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-green-400 rounded-full"></div>
              <span className="text-sm text-gray-600">Online</span>
            </div>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {messages.map((message, index) => (
          <div
            key={message.id}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-3xl rounded-2xl px-4 py-3 ${message.role === 'user'
                  ? 'bg-primary-500 text-white'
                  : 'bg-white shadow-sm border border-gray-200'
                }`}
            >
              <div className="whitespace-pre-wrap">
                {message.content}
                {loading && message.role === 'assistant' && index === messages.length - 1 && message.content && (
                  <span className="inline-block w-2 h-4 bg-gray-400 ml-1 animate-pulse">|</span>
                )}
              </div>

              {/* Resume preview similar to App.tsx */}
              {message.resume_json && (
                <div className="mt-4 p-4 bg-gray-50 rounded-xl border">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold text-gray-900">📄 Generated Resume</h4>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => downloadJSON(message.resume_json)}
                        className="px-3 py-1 bg-blue-500 text-white text-sm rounded-lg hover:bg-blue-600"
                      >
                        📄 JSON
                      </button>
                      {message.pdf_filename && (
                        <button
                          onClick={() => downloadPDF(message.pdf_filename!)}
                          className="px-3 py-1 bg-red-500 text-white text-sm rounded-lg hover:bg-red-600"
                        >
                          📑 PDF
                        </button>
                      )}
                    </div>
                  </div>
                  <ResumePreview resume={message.resume_json} />
                </div>
              )}

              <div className="text-xs opacity-70 mt-2">
                {message.timestamp && new Date(message.timestamp).toLocaleTimeString()}
              </div>
            </div>
          </div>
        ))}

        {loading && messages[messages.length - 1]?.content === '' && (
          <div className="flex justify-start">
            <div className="bg-white shadow-sm border border-gray-200 rounded-2xl px-4 py-3">
              <div className="flex items-center space-x-2">
                <LoadingSpinner size="sm" />
                <span className="text-gray-500 text-sm">Mr Elite is thinking...</span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <div className="px-6 py-2">
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion, index) => (
              <button
                key={index}
                onClick={() => handleSuggestionClick(suggestion)}
                className="px-3 py-1 bg-primary-100 text-primary-700 text-sm rounded-full hover:bg-primary-200 transition-colors"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input Area similar to App.tsx */}
      <div className="bg-white border-t border-gray-200 px-6 py-4">
        <div className="relative" ref={toolsDropdownRef}>
          {/* Agent Selector Pop-up */}
          {showToolsDropdown && (
            <div className="absolute bottom-full mb-2 w-72 bg-white border rounded-xl shadow-lg p-2">
              <p className="px-2 py-1 text-xs font-semibold text-gray-500">TOOLS</p>
              <ul>
                {availableAgents.map((agent) => (
                  <li key={agent.id}>
                    <button
                      onClick={() => toggleAgent(agent.id)}
                      className={`w-full text-left p-2 rounded-lg hover:bg-gray-100 flex items-center space-x-3 ${
                        selectedTools.includes(agent.id) ? 'bg-blue-50' : ''
                      }`}
                    >
                      <span className="text-xl">{agent.name.split(' ')[0]}</span>
                      <div>
                        <p className="font-semibold text-gray-800">{agent.name.substring(agent.name.indexOf(' ') + 1)}</p>
                        <p className="text-xs text-gray-500">{agent.description}</p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Input bar */}
          <div className="flex space-x-3">
            {/* Agent Toggle Button */}
            <button
              onClick={() => setShowToolsDropdown(!showToolsDropdown)}
              className="w-12 h-12 flex-shrink-0 bg-gray-200 hover:bg-gray-300 text-gray-600 rounded-full flex items-center justify-center font-bold text-2xl"
              disabled={loading}
            >
              +
            </button>

            <textarea
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                selectedTools.includes('resume_generator')
                  ? "Describe the job or role you want to tailor your resume for..."
                  : "Ask a question, or select a tool with '+'..."
              }
              className="flex-1 resize-none border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={1}
              disabled={loading}
            />

            <button
              onClick={handleSend}
              disabled={loading || (!inputMessage.trim() && selectedTools.length === 0)}
              className="px-6 py-2 text-white rounded-xl font-medium bg-blue-500 hover:bg-blue-600 disabled:opacity-50"
            >
              {loading ? "⏳" :"Send"}
            </button>
          </div>
        </div>

        {/* Selected Agents Display Area */}
        {selectedTools.length > 0 && (
          <div className="flex items-center flex-wrap gap-2 mt-3 px-1">


            {selectedTools.map(agentId => {
              const agent = availableAgents.find(a => a.id === agentId)
              return agent ? (
                <div key={agent.id} className="flex items-center bg-blue-100 text-blue-800 text-sm font-medium pl-3 pr-2 py-1 rounded-full border-2 border-blue-300">
                  {agent.name}
                  <button onClick={() => toggleAgent(agent.id)} className="ml-2 text-blue-600 hover:text-blue-800">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ) : null
            })}
          </div>
        )}
      </div>
    </div>
  )
}

// ResumePreview component similar to App.tsx
function ResumePreview({ resume }: { resume: any }) {
  const content = resume?.content || {}
  const sectionOrder = Object.keys(content)

  const HeaderSection = ({ header }: { header: any }) => (
    <div>
      <div className="text-xl font-semibold">{header.name}</div>
      <div className="text-sm text-neutral-600">
        {[header.location, header.email, header.phone].filter(Boolean).join(" • ")}
      </div>
      {header.links?.length > 0 && (
        <div className="text-sm text-neutral-600 flex flex-wrap gap-2 mt-1">
          {header.links.map((l: any, linkIndex: number) => (
            <a key={linkIndex} href={l.url} target="_blank" rel="noopener noreferrer" className="underline">
              {l.label || l.type}
            </a>
          ))}
        </div>
      )}
    </div>
  )

  const SummarySection = ({ summary }: { summary: string }) => (
    <section>
      <h5 className="text-sm font-semibold mb-1">Summary</h5>
      <p className="text-sm text-neutral-800">{summary}</p>
    </section>
  )

  const SkillsSection = ({ skills }: { skills: any }) => (
    <section>
      <h5 className="text-sm font-semibold mb-1">Skills</h5>
      <div className="flex flex-wrap gap-2">
        {(skills?.primary || []).map((s: string, i: number) => (
          <span key={i} className="px-2 py-1 border rounded-lg text-xs">{s}</span>
        ))}
      </div>
    </section>
  )

  const ExperienceSection = ({ exps }: { exps: any[] }) => (
    <section>
      <h5 className="text-sm font-semibold mb-2">Experience</h5>
      <div className="space-y-3">
        {exps.map((e: any, i: number) => (
          <div key={i} className="p-3 rounded-xl border">
            <div className="font-medium">{e.company} — {e.role}</div>
            <div className="text-xs text-neutral-600">
              {e.start} – {e.end} {e.location ? `• ${e.location}` : ""}
            </div>
            <ul className="list-disc pl-5 text-sm mt-1 space-y-1">
              {(e.bullets || []).map((b: string, j: number) => <li key={j}>{b}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )

  const ProjectsSection = ({ prjs }: { prjs: any[] }) => (
    <section>
      <h5 className="text-sm font-semibold mb-2">Projects</h5>
      <div className="space-y-3">
        {prjs.map((p: any, i: number) => (
          <div key={i} className="p-3 rounded-xl border">
            <div className="font-medium">
              {p.name}
              {p.link && <a className="ml-2 underline text-xs" href={p.link} target="_blank" rel="noopener noreferrer">link</a>}
            </div>
            <ul className="list-disc pl-5 text-sm mt-1 space-y-1">
              {(p.bullets || []).map((b: string, j: number) => <li key={j}>{b}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )

  const EducationSection = ({ edu }: { edu: any[] }) => (
    <section>
      <h5 className="text-sm font-semibold mb-2">Education</h5>
      <div className="space-y-2">
        {edu.map((e: any, i: number) => (
          <div key={i} className="text-sm">
            <div className="font-medium">{e.school}</div>
            <div className="text-neutral-700">{e.degree} ({e.start} – {e.end})</div>
            {e.gpa && <div className="text-neutral-700">GPA: {e.gpa}</div>}
          </div>
        ))}
      </div>
    </section>
  )

  return (
    <div className="border rounded-2xl p-4 space-y-4">
      {sectionOrder.map((sectionKey) => {
        const sectionData = content[sectionKey]
        if (!sectionData) return null

        switch (sectionKey) {
          case 'header':
            return <HeaderSection key={sectionKey} header={sectionData} />
          case 'summary':
            return <SummarySection key={sectionKey} summary={sectionData} />
          case 'skills':
            return <SkillsSection key={sectionKey} skills={sectionData} />
          case 'experience':
            return <ExperienceSection key={sectionKey} exps={sectionData} />
          case 'projects':
            return <ProjectsSection key={sectionKey} prjs={sectionData} />
          case 'education':
            return <EducationSection key={sectionKey} edu={sectionData} />
          default:
            return null
        }
      })}
    </div>
  )
}

export default ChatPage