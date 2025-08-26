"""
LLM service for chat functionality
"""

import httpx
import json
from typing import List, Dict, Any, AsyncGenerator
from app.core.config import settings

class LLMService:
    def __init__(self):
        pass
        
    async def chat(self, system_prompt: str, user_message: str) -> str:
        """Generate chat response using Ollama"""
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.post(
                    f"{settings.OLLAMA_BASE_URL}/api/generate",
                    json={
                        "model": "llama3.1:8b",
                        "prompt": f"System: {system_prompt}\n\nUser: {user_message}\n\nAssistant:",
                        "stream": False
                    }
                )
                response.raise_for_status()
                result = response.json()
                return result.get("response", "I'm sorry, I couldn't generate a response.")
        except Exception as e:
            print(f"LLM error: {e}")
            return "I'm having trouble connecting to the AI service. Please try again later."
    
    async def chat_stream(self, system_prompt: str, user_message: str):
        """Generate streaming chat response using Ollama with word boundary preservation"""
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                async with client.stream(
                    "POST",
                    f"{settings.OLLAMA_BASE_URL}/api/generate",
                    json={
                        "model": "llama3.1:8b",
                        "prompt": f"System: {system_prompt}\n\nUser: {user_message}\n\nAssistant:",
                        "stream": True,
                        "options": {
                            "temperature": 0.7,
                            "top_p": 0.9,
                            "repeat_penalty": 1.1,
                            "stop": ["\n\nUser:", "\n\nSystem:", "User:", "System:"]
                        }
                    }
                ) as response:
                    response.raise_for_status()
                    full_response = ""
                    buffer = ""  # Buffer to accumulate tokens until word boundary
                    
                    async for line in response.aiter_lines():
                        if line.strip():
                            try:
                                chunk = json.loads(line)
                                if chunk.get("response"):
                                    token = chunk["response"]
                                    buffer += token
                                    
                                    # Check if we have complete words to send
                                    words_to_send = self._extract_complete_words(buffer)
                                    if words_to_send:
                                        # Filter out repetitive patterns
                                        if not self._is_repetitive(full_response + words_to_send):
                                            full_response += words_to_send
                                            yield words_to_send
                                        
                                        # Remove sent words from buffer
                                        buffer = buffer[len(words_to_send):]
                                    
                                if chunk.get("done", False):
                                    # Send any remaining buffer content
                                    if buffer.strip():
                                        if not self._is_repetitive(full_response + buffer):
                                            yield buffer
                                    break
                            except json.JSONDecodeError:
                                continue
        except Exception as e:
            print(f"LLM streaming error: {e}")
            yield "I'm having trouble connecting to the AI service. Please try again later."
    
    def _extract_complete_words(self, buffer: str) -> str:
        """Extract complete words from buffer, preserving word boundaries"""
        if len(buffer) < 3:  # Wait for more content
            return ""
        
        # Find the last space or punctuation to determine word boundary
        word_boundaries = [' ', '.', ',', '!', '?', ';', ':', '\n', '\t']
        last_boundary = -1
        
        for i in range(len(buffer) - 1, -1, -1):
            if buffer[i] in word_boundaries:
                last_boundary = i
                break
        
        if last_boundary > 0:
            return buffer[:last_boundary + 1]
        
        # If no boundary found but buffer is getting long, send it anyway
        if len(buffer) > 20:
            return buffer
        
        return ""
    
    def _is_repetitive(self, text: str, threshold: int = 10) -> bool:
        """Check if text contains repetitive patterns"""
        if len(text) < 20:
            return False
        
        # Check for repeated words
        words = text.split()
        if len(words) >= 4:
            last_words = words[-4:]
            if len(set(last_words)) <= 2:  # Too many repeated words
                return True
        
        # Check for repeated character sequences
        if len(text) >= threshold:
            last_chunk = text[-threshold:]
            for i in range(2, threshold // 2):
                pattern = last_chunk[-i:]
                if pattern in last_chunk[:-i] and len(pattern.strip()) > 1:
                    return True
        
        return False
    
    async def generate_response(self, prompt: str) -> str:
        """Generate a response for any prompt using Ollama"""
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(
                    f"{settings.OLLAMA_BASE_URL}/api/generate",
                    json={
                        "model": "llama3.1:8b",
                        "prompt": prompt,
                        "stream": False
                    }
                )
                response.raise_for_status()
                result = response.json()
                return result.get("response", "{}")
        except Exception as e:
            print(f"LLM generation error: {e}")
            # Return empty JSON structure on error
            return '{"full_name": "", "email": "", "phone": "", "location": "", "experiences": [], "skills": [], "languages": [], "education": {}, "social_links": {}}'
    
    def build_rag_context(self, user_profile: Dict[str, Any]) -> str:
        """Build context from user profile for RAG"""
        context_parts = []
        
        # Basic info
        if user_profile.get("full_name"):
            context_parts.append(f"User's name: {user_profile['full_name']}")
        
        if user_profile.get("years_of_experience"):
            context_parts.append(f"Years of experience: {user_profile['years_of_experience']}")
        
        if user_profile.get("location"):
            context_parts.append(f"Location: {user_profile['location']}")
        
        # Skills
        if user_profile.get("skills"):
            skills_str = ", ".join(user_profile["skills"])
            context_parts.append(f"Skills: {skills_str}")
        
        # Bio
        if user_profile.get("bio"):
            context_parts.append(f"Bio: {user_profile['bio']}")
        
        return "\n".join(context_parts)

llm_service = LLMService()