# Mr Elite 2 - Simplified Chatbot

A streamlined version of the Mr Elite career assistant with core functionalities:

- User authentication (login/register)
- Experience management with skip option
- Profile page
- Chat interface with RAG using profile data
- Clean, minimal UI

## Features

- **Authentication**: Simple login/register system
- **Profile Management**: Add experiences, skills, and basic info
- **Smart Chat**: RAG-enhanced chat using your profile data
- **Skip Options**: Quick setup flow with skip buttons
- **Responsive Design**: Clean, modern interface

## Tech Stack

**Backend:**
- FastAPI
- SQLAlchemy
- PostgreSQL (or SQLite for development)
- Vector embeddings for RAG
- JWT authentication
- Ollama for local LLM

**Frontend:**
- React + TypeScript
- Tailwind CSS
- Vite

## Quick Start

### Option 1: One-Command Start (Recommended)

```bash
# Setup (first time only)
./setup.sh

# Start both backend and frontend
./start.sh
```

### Option 2: Manual Setup

```bash
# 1. Setup backend
cd backend
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env file with your configuration

# 2. Setup frontend
cd ../frontend
npm install

# 3. Start backend (in one terminal)
cd backend
source venv/bin/activate
python -m uvicorn app.main:app --reload

# 4. Start frontend (in another terminal)
cd frontend
npm run dev
```

### Windows Users

Use `start.bat` instead of `start.sh`:

```cmd
start.bat
```

## Access Points

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000
- **API Documentation**: http://localhost:8000/docs

## Prerequisites

- Python 3.8+
- Node.js 16+
- PostgreSQL (optional - can use SQLite for development)
- Ollama (for local LLM) - Install from https://ollama.ai

## Configuration

1. **Database**: Update `DATABASE_URL` in `backend/.env`
   - PostgreSQL: `postgresql://user:password@localhost:5432/mrelite2`
   - SQLite: `sqlite:///./mrelite2.db`

2. **LLM**: Make sure Ollama is running with llama3.2 model:
   ```bash
   ollama pull llama3.2
   ollama serve
   ```

3. **Environment**: Copy `backend/.env.example` to `backend/.env` and update values

## Project Structure

```
mr-elite-2/
├── backend/           # FastAPI backend
│   ├── app/          # Application code
│   ├── requirements.txt
│   └── .env.example
├── frontend/          # React frontend
│   ├── src/          # Source code
│   ├── package.json
│   └── vite.config.ts
├── start.sh          # Start script (Linux/Mac)
├── start.bat         # Start script (Windows)
├── setup.sh          # Setup script
└── README.md
```

## Development

- Backend runs on port 8000 with auto-reload
- Frontend runs on port 5173 with hot reload
- Both services start automatically with the start script
- Press Ctrl+C to stop all services