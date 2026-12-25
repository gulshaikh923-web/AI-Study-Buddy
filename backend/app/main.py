from contextlib import asynccontextmanager
import logging

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db, init_db
from app.models import Conversation, Message, utc_now
from app.schemas import (
    ChatRequest,
    ChatResponse,
    ConversationCreate,
    ConversationDetail,
    ConversationSummary,
    MessageOut,
)
from app.services.openrouter import OpenRouterError, generate_study_response

logger = logging.getLogger("ai_study_buddy")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    if settings.sqlalchemy_database_url:
        try:
            init_db()
            logger.info("PostgreSQL database initialized.")
        except Exception as exc:
            logger.warning("Database initialization skipped/failed at startup: %s", exc)
    yield


settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def make_conversation_title(first_message: str) -> str:
    """Create a concise conversation title from the student's first question."""
    cleaned = " ".join(first_message.strip().split())
    if len(cleaned) <= 55:
        return cleaned
    return cleaned[:52].rstrip() + "..."


@app.get("/")
def root():
    return {"app": "AI Study Buddy API", "status": "running"}


@app.get("/api/health")
def health_check(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database connection failed: {exc}",
        ) from exc
    return {"status": "ok", "database": "connected"}


@app.get("/api/conversations", response_model=list[ConversationSummary])
def list_conversations(db: Session = Depends(get_db)):
    rows = (
        db.query(
            Conversation,
            func.count(Message.id).label("message_count"),
        )
        .outerjoin(Message, Conversation.id == Message.conversation_id)
        .group_by(Conversation.id)
        .order_by(Conversation.updated_at.desc())
        .all()
    )
    return [
        ConversationSummary(
            id=conv.id,
            title=conv.title,
            language=conv.language,
            created_at=conv.created_at,
            updated_at=conv.updated_at,
            message_count=msg_count,
        )
        for conv, msg_count in rows
    ]


@app.post("/api/conversations", response_model=ConversationDetail, status_code=status.HTTP_201_CREATED)
def create_conversation(payload: ConversationCreate, db: Session = Depends(get_db)):
    title = (payload.title or "New Study Chat").strip() or "New Study Chat"
    conv = Conversation(title=title, language=payload.language)
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return ConversationDetail(
        id=conv.id,
        title=conv.title,
        language=conv.language,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        messages=[],
    )


@app.get("/api/conversations/{conversation_id}", response_model=ConversationDetail)
def get_conversation(conversation_id: str, db: Session = Depends(get_db)):
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    return ConversationDetail(
        id=conv.id,
        title=conv.title,
        language=conv.language,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        messages=[MessageOut.model_validate(m) for m in conv.messages],
    )


@app.delete("/api/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(conversation_id: str, db: Session = Depends(get_db)):
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    db.delete(conv)
    db.commit()


@app.post("/api/chat", response_model=ChatResponse)
async def chat(payload: ChatRequest, db: Session = Depends(get_db)):
    # 1. Load existing conversation or create a new one
    if payload.conversation_id:
        conv = db.query(Conversation).filter(Conversation.id == payload.conversation_id).first()
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
        if conv.title == "New Study Chat" and not conv.messages:
            conv.title = make_conversation_title(payload.message)
        conv.language = payload.language
    else:
        conv = Conversation(
            title=make_conversation_title(payload.message),
            language=payload.language,
        )
        db.add(conv)
        db.flush()

    # 2. Gather prior history for follow-up context
    prior_messages = (
        db.query(Message)
        .filter(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    history_for_ai = [{"role": m.role, "content": m.content} for m in prior_messages]
    history_for_ai.append({"role": "user", "content": payload.message})

    # 3. Call OpenRouter API before committing user+assistant messages together
    #    (or save user message first? Calling AI before committing keeps DB clean if AI fails,
    #    while still preserving full context).
    try:
        ai_reply = await generate_study_response(history_for_ai, payload.language)
    except OpenRouterError as exc:
        db.rollback()
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    # 4. Save both user message and assistant response to PostgreSQL
    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        content=payload.message,
        language=payload.language,
    )
    assistant_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        content=ai_reply,
        language=payload.language,
    )
    conv.updated_at = utc_now()

    db.add(user_msg)
    db.add(assistant_msg)
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)
    db.refresh(conv)

    return ChatResponse(
        conversation_id=conv.id,
        conversation_title=conv.title,
        language=payload.language,
        user_message=MessageOut.model_validate(user_msg),
        assistant_message=MessageOut.model_validate(assistant_msg),
    )
