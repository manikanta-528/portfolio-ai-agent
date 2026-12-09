# Portfolio AI Agent — Sri Lakshmi Sai Manikanta Ravanam

A full-stack personal portfolio website with an integrated **RAG-powered AI Voice & Chat Assistant**. Visitors and recruiters can browse projects, skills, certifications, and experience, download the resume, or ask questions by text or voice and hear grounded spoken answers.

---

## Table of Contents
1. [Project Structure](#project-structure)
2. [Website Overview & Features](#website-overview--features)
3. [Frontend Documentation](#frontend-documentation)
4. [Backend & RAG Documentation](#backend--rag-documentation)
5. [Local Development Setup](#local-development-setup)
6. [Before Publishing Checklist](#before-publishing-checklist)
7. [Deployment Guide (Render + Vercel/Netlify)](#deployment-guide-render--vercelnetlify)

---

## Project Structure

```text
portfolio-ai-agent/
├── .gitignore                 # Ignores .env, venv, node_modules, dist, caches
├── README.md                  # Complete documentation (Website, Frontend & Backend)
├── backend/
│   ├── main.py                # FastAPI app, /health & /chat endpoints, CORS, IP rate limiting
│   ├── rag.py                 # RAG pipeline (chunking, Gemini embeddings, cosine retrieval, generation)
│   ├── profile.txt            # Knowledge base (built only from published items in data.js)
│   └── requirements.txt       # Python dependencies
└── frontend/
    ├── index.html             # HTML shell & Google Fonts (Archivo + IBM Plex Sans)
    ├── package.json           # Node dependencies & Vite scripts
    ├── vite.config.js         # Vite + React plugin configuration
    ├── public/
    │   ├── profile.jpg        # Portrait photo shown in the Hero section
    │   └── resume.pdf         # Downloadable PDF resume served at /resume.pdf
    └── src/
        ├── main.jsx           # React entry point mounting <App /> into #root
        ├── App.jsx            # Main portfolio layout & sections
        ├── VoiceAgent.jsx     # Floating AI chat & voice assistant widget
        ├── data.js            # Single source of truth for all portfolio content
        └── App.css            # Gradient theme, frosted card styles, responsive layout
```

---

## Website Overview & Features

- **Portfolio Sections:**
  - **Sticky Glass Navigation Bar:** Quick jump links, mobile hamburger menu (`<= 760px`), and a direct **Resume** PDF download button.
  - **Hero:** Availability badge (*Open to All Roles*), title, summary bio, action buttons, active profile links (**GitHub**, **LeetCode**, **Email**, plus **LinkedIn** when added), and framed portrait photo.
  - **Skills:** Categorized skill cards (Languages, Web, AI & LLM, Data & Vision, Cloud & Platforms, Tools & Practices).
  - **Experience & Education:** Vertical timeline showing B.E. in Electrical & Electronics Engineering (`2022 – 2026`, `CGPA: 7.42`) and internships.
  - **Projects:** 2-column responsive project grid (featuring the Final Year Solar Agribot across the top row); `"View code"` appears automatically whenever a project has a GitHub repository URL.
  - **Certifications & Achievements:** Verified credentials grid (NxtWave, Salesforce, Tata/Forage, IBM). The Achievements section stays hidden publicly until at least one achievement is published.
  - **Contact:** Deep ocean-teal showcase card with email, click-to-call phone link, location (Amalapuram, Andhra Pradesh), and social links.
- **Interactive AI Voice & Chat Assistant:**
  - Floating bottom-right widget with an initial greeting bubble (no autoplay audio on page load).
  - Silently pre-warms `GET /health` on page load and shows `"Waking up the assistant, this can take up to a minute."` if a cold-start request takes longer than 4s (`65s` timeout).
  - **Browser Web Speech API:** Voice-to-text microphone input (`SpeechRecognition` / `webkitSpeechRecognition`, automatically hidden in unsupported browsers), optional spoken replies (`speechSynthesis`) with a mute/unmute toggle, and clear text states (`"Listening..."`, `"Thinking..."`, `"Speaking..."`).

---

## Frontend Documentation

### Tech Stack
- **React 18** (`react`, `react-dom`)
- **Vite 5** (`vite`, `@vitejs/plugin-react`)
- **Icons:** `lucide-react`
- **Styling:** Plain CSS (`src/App.css`) with a multi-stop sky-slate/sage background gradient, frosted translucent cards (`backdrop-filter: blur`), and accessible keyboard focus & `prefers-reduced-motion` support.

### Managing Portfolio Content (`frontend/src/data.js`)
All portfolio content lives in `frontend/src/data.js` so you do not need to edit layout code in `App.jsx` to add projects, skills, or certifications:
1. Open `frontend/src/data.js` and locate the section (`LINKS`, `EDUCATION`, `SKILLS`, `EXPERIENCE`, `PROJECTS`, `CERTIFICATIONS`, `ACHIEVEMENTS`).
2. Copy or uncomment a template object and fill in your details.
3. Control visibility using `published`:
   - `published: true` → visible to everyone (both local dev and production build).
   - `published: false` → **draft mode**, visible only during `npm run dev` with a `"Draft (Only visible to you)"` badge and hidden automatically in `npm run build`.
4. **Assets (`frontend/public/`):**
   - Replace `frontend/public/profile.jpg` anytime to update your portrait photo.
   - Replace `frontend/public/resume.pdf` anytime (keeping the same filename) to update your downloadable resume.

### Frontend Environment Variables (`frontend/.env`)
| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | `http://localhost:8000` (dev) / same-origin (build) | Optional backend URL if hosting frontend separately from FastAPI |

### Frontend Commands
```powershell
cd portfolio-ai-agent\frontend
npm install     # Install dependencies
npm run dev     # Start local Vite dev server at http://localhost:5173
npm run build   # Build optimized static output into dist/
npm run preview # Preview the production build locally
```

---

## Backend & RAG Documentation

### Architecture & Tech Stack
- **Framework:** Python + FastAPI + Uvicorn
- **LLM & SDK:** Google Gemini API via the official `google-genai` Python SDK (`>= 3.5.0`)
  - **Chat Model:** `gemini-3.5-flash-lite` (fast Free Tier default, with automatic fallback to `gemini-3.1-flash-lite` and `gemini-4-hydrogen`)
  - **Embedding Model:** `gemini-embedding-001` (`768` dimensions)
- **RAG Pipeline (`backend/rag.py`):**
  1. **Load & Chunk:** Reads `backend/profile.txt` at startup and splits it into paragraph chunks (`chunk_document`), skipping separators and lines shorter than 50 characters.
  2. **Embed & Persist:** Generates document embeddings (`task_type="RETRIEVAL_DOCUMENT"`) with `gemini-embedding-001` and caches them in `.vector_cache.json` keyed by a SHA-256 hash of `profile.txt` so restarts skip redundant API calls.
  3. **Retrieve:** For each visitor question, embeds the query (`task_type="RETRIEVAL_QUERY"`), ranks chunks using cosine similarity, and retrieves the top 6 chunks (automatically falling back to keyword-overlap scoring if embeddings are unavailable).
  4. **Generate:** Injects the retrieved context and recent conversation turns into `client.interactions.create(..., store=False)` to produce a grounded reply (the Gemini call has a 30-second timeout).

### Backend Files
| File | Description |
| :--- | :--- |
| `backend/main.py` | FastAPI app initialization, `lifespan` RAG startup hook, CORS middleware, `SlidingWindowRateLimiter`, Pydantic request/response models, `/health` and `/chat` routes |
| `backend/rag.py` | Document loader, paragraph chunker, `PortfolioVectorStore` with `.vector_cache.json`, cosine similarity & keyword fallback retrieval, and Gemini generation (`ask_rag`) |
| `backend/profile.txt` | Plain-text knowledge base populated only from `published: true` items in `frontend/src/data.js` (drafts excluded) |
| `backend/requirements.txt` | Dependencies, as version ranges (`fastapi`, `uvicorn[standard]`, `google-genai`, `python-dotenv`, `pydantic`) |

### Backend Environment Variables (`backend/.env`)
Create a `backend/.env` file and set your keys:

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Yes | — | Google AI Studio API key (https://aistudio.google.com/apikey) |
| `ALLOWED_ORIGINS` | Recommended | `http://localhost:5173` | Comma-separated production frontend URLs allowed by CORS (`localhost:5173` and `127.0.0.1:5173` are also allowed, unless `ENVIRONMENT=production` is set together with `ALLOWED_ORIGINS`) |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Primary Gemini model identifier (automatically falls back if overloaded) |
| `RATE_LIMIT_MAX` | No | `20` | Maximum `/chat` requests allowed per IP inside the rate-limit window |
| `RATE_LIMIT_WINDOW_SECONDS` | No | `60` | Rate-limit sliding window duration in seconds |
| `ENVIRONMENT` | No | — | Set to `production` on the live server so only `ALLOWED_ORIGINS` (not localhost) is allowed by CORS |
| `TRUST_PROXY_HEADERS` | No | `false` | Set to `true` behind a reverse proxy (e.g. Render) so the client IP is read from `X-Forwarded-For` |
| `GEMINI_EMBEDDING_MODEL` | No | `gemini-embedding-001` | Embedding model identifier |

### API Endpoints

#### `GET /health`
Health check endpoint for Render and uptime monitoring.
- **Response (`200 OK`):**
  ```json
  { "status": "ok" }
  ```

#### `POST /chat`
Retrieves relevant context from `profile.txt` and returns a concise grounded answer.
- **Request Body:**
  ```json
  {
    "message": "What are Manikanta's top projects?",
    "history": [
      { "role": "assistant", "text": "Hi! I'm Manikanta's AI assistant. Ask me if you want to know about him." }
    ]
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "reply": "Manikanta's projects include a Multi-Purpose Bluetooth Controlled Solar Agribot, an AI-Based Real-Time Face Detection System using OpenCV, and an IoT-Enabled Smart Alcohol Detection System with Arduino."
  }
  ```

### Guardrails & Abuse Protection
- **Strict Hallucination Prevention:** System instructions restrict Gemini to facts present in the retrieved chunks of `profile.txt`. For unknown or off-topic questions, the assistant politely declines and offers Manikanta's email (`srisairavanam@gmail.com`) and phone (`+91 6281235413`).
- **Voice-Friendly Replies:** Responses are limited to 2–3 concise third-person plain-text sentences (`thinking_level: "low"`, `max_output_tokens: 1024`) so they sound natural via Web Speech API text-to-speech.
- **Rate Limiting & Input Validation:** Enforces a sliding-window limit of `20` requests/minute per IP (`429 Too Many Requests` when exceeded) and rejects empty or `> 500`-character messages (`422 Unprocessable Entity`).

---

## Local Development Setup

### Option 1 — Run Everything on One Server (`http://localhost:8000`)

Build the frontend once into `frontend/dist/`, then run FastAPI (`uvicorn`) to serve both the portfolio website and `/chat` API from a single server:

```powershell
# 1. Build frontend static files
cd portfolio-ai-agent\frontend
npm install --no-package-lock
npm run build

# 2. Start the single FastAPI server
cd ..\backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
# Create backend\.env containing: GEMINI_API_KEY=your_real_key_here
uvicorn main:app --reload --port 8000
```
Open `http://localhost:8000/` for the full website and AI assistant (`http://localhost:8000/health` returns `{"status":"ok"}`). Re-run `npm run build` inside `frontend/` whenever you edit files in `frontend/src/`.

### Option 2 — Two-Server Dev Mode (Instant React Live Reload)
- Keep FastAPI running on `http://localhost:8000` and additionally run `npm run dev` inside `frontend/` to preview live edits at `http://localhost:5173/`.

---

## Before Publishing Checklist

- [ ] Add your `GEMINI_API_KEY` to `backend/.env` (never commit `.env` to Git).
- [ ] Replace placeholder `frontend/public/resume.pdf` with your actual resume PDF.
- [ ] In `frontend/src/data.js`, fill in:
  - `LINKS.linkedin` URL
  - Organization and dates for the VLSI internship in `EXPERIENCE`
  - Date for IBM `SQL Certification` in `CERTIFICATIONS` (if applicable)
  - Direct GitHub repository URLs in each project's `code` field (to show `"View code"` buttons)
- [ ] Whenever you update published details in `frontend/src/data.js`, update `backend/profile.txt` to keep the AI assistant in sync.

---

## Deployment Guide (Render + Vercel/Netlify)

### 1. Deploy Backend on Render
1. Push the `portfolio-ai-agent` repository to GitHub.
2. In **Render**, click **New + → Web Service** and connect your GitHub repository:
   - **Root Directory:** `backend`
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path:** `/health`
3. Under **Environment Variables**, add:
   - `GEMINI_API_KEY` = your Google AI Studio key
   - `ALLOWED_ORIGINS` = your deployed frontend URL (for example `https://your-site.vercel.app`)

### 2. Deploy Frontend on Vercel or Netlify
1. Import the repository with **Root Directory** set to `frontend`.
2. Build settings:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add environment variable:
   - `VITE_API_URL` = your Render backend URL (for example `https://your-backend.onrender.com`)
4. Deploy — then ensure that frontend domain is listed in `ALLOWED_ORIGINS` on Render.
