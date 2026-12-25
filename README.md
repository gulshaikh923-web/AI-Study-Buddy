# AI Study Buddy

An AI-powered academic chatbot web application built for students to ask academic questions, ask follow-ups, and receive clear educational explanations in **English** or **Roman Urdu**.

## Features

- **AI Academic Tutor (OpenRouter API):** Real-time educational explanations with multi-turn follow-up context.
- **English & Roman Urdu Support:** Dedicated language selector plus automatic handling for English, Roman Urdu, Urdu-script questions answered in Roman Urdu, and mixed English/Roman Urdu.
- **Persistent Chat History (PostgreSQL):** Conversations and messages are stored in PostgreSQL and remain available across page refreshes.
- **Modern Responsive UI:** Built with React, Vite, Tailwind CSS, and Lucide icons, including New Chat, Conversation History sidebar, and markdown rendering.
- **Secure Architecture:** OpenRouter API keys and database credentials are stored strictly in backend environment variables.

## Technology Stack

- **Frontend:** React.js, Vite, Tailwind CSS
- **Backend:** Python, FastAPI, SQLAlchemy, Uvicorn
- **Database:** PostgreSQL (`psycopg` v3)
- **AI Provider:** OpenRouter API
- **Deployment:** Vercel (Frontend) + Render (Backend & Managed PostgreSQL)

## Project Structure

```text
AI Study buddy/
├── backend/
│   ├── app/
│   │   ├── services/
│   │   │   └── openrouter.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── main.py
│   │   ├── models.py
│   │   └── schemas.py
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/client.js
│   │   ├── components/
│   │   │   ├── ChatMessage.jsx
│   │   │   ├── EmptyState.jsx
│   │   │   ├── LanguageSelector.jsx
│   │   │   └── Sidebar.jsx
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   ├── vercel.json
│   └── vite.config.js
├── .env.example
├── .gitignore
├── render.yaml
└── README.md
```

## Local Setup

### 1. Prerequisites

- Python 3.11+
- Node.js 18+
- A PostgreSQL database (local or hosted, e.g. Render / Neon / Supabase)
- An OpenRouter API key from [https://openrouter.ai/](https://openrouter.ai/)

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
```

Create `backend/.env` from `backend/.env.example`:

```env
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_MODEL=openai/gpt-4o-mini
DATABASE_URL=postgresql://username:password@host:5432/ai_study_buddy
CORS_ORIGINS=http://localhost:5173
```

Start the FastAPI server:

```bash
uvicorn app.main:app --reload --port 8000
```

Verify health endpoint: `http://localhost:8000/api/health`

### 3. Frontend Setup

```bash
cd frontend
npm install
```

Create `frontend/.env` from `frontend/.env.example`:

```env
VITE_API_BASE_URL=http://localhost:8000
```

Start the development server:

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

## API Endpoints

- `GET /` — API status
- `GET /api/health` — Database connectivity check
- `GET /api/conversations` — List all saved conversations
- `POST /api/conversations` — Create a new conversation
- `GET /api/conversations/{id}` — Retrieve a conversation and its messages
- `DELETE /api/conversations/{id}` — Delete a conversation
- `POST /api/chat` — Send a question, call OpenRouter, and persist both user and AI messages

## Deployment

### Backend on Render

1. Push this repository to GitHub.
2. Create a **PostgreSQL** database on Render and copy its **External/Internal Database URL**.
3. Create a **Web Service** on Render (or use `render.yaml` Blueprint) with:
   - **Root Directory:** `backend`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Add environment variables on Render:
   - `OPENROUTER_API_KEY`
   - `OPENROUTER_MODEL` (e.g. `openai/gpt-4o-mini`)
   - `DATABASE_URL`
   - `CORS_ORIGINS` (your Vercel URL, e.g. `https://ai-study-buddy.vercel.app`)

### Frontend on Vercel

1. Import the same GitHub repository in Vercel.
2. Set **Root Directory** to `frontend`.
3. Add environment variable:
   - `VITE_API_BASE_URL` = your Render backend URL (e.g. `https://ai-study-buddy-api.onrender.com`)
4. Deploy!
