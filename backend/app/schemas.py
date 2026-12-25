from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

LanguageLiteral = Literal["english", "roman_urdu"]


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    conversation_id: str
    role: Literal["user", "assistant"]
    content: str
    language: str
    created_at: datetime


class ConversationCreate(BaseModel):
    title: Optional[str] = Field(default="New Study Chat", max_length=200)
    language: LanguageLiteral = "english"


class ConversationSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    language: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0


class ConversationDetail(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    language: str
    created_at: datetime
    updated_at: datetime
    messages: list[MessageOut] = []


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: Optional[str] = None
    language: LanguageLiteral = "english"

    @field_validator("message")
    @classmethod
    def strip_and_validate_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty or whitespace only.")
        return cleaned


class ChatResponse(BaseModel):
    conversation_id: str
    conversation_title: str
    language: LanguageLiteral
    user_message: MessageOut
    assistant_message: MessageOut
