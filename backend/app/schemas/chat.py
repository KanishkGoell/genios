"""
Chat schemas
"""

from pydantic import BaseModel
from typing import List, Optional, Dict, Any

class ChatRequest(BaseModel):
    message: str
    history: List[Dict[str, str]] = []

class ChatResponse(BaseModel):
    message: str
    suggestions: Optional[List[str]] = []
    metadata: Optional[Dict[str, Any]] = {}