"""FastAPI backend for Manikanta Ravanam's portfolio AI voice/chat assistant."""

# Allows Python to evaluate type hints as strings (prevents forward-reference errors and keeps hints clean).
from __future__ import annotations

# Standard library imports:
import ipaddress                             # Validates IP addresses extracted from request/proxy headers
import logging                               # Logs startup status, warnings, and errors to the console
import os                                    # Reads environment variables (like ALLOWED_ORIGINS, RATE_LIMIT_MAX)
import threading                             # Provides a thread Lock so rate limiting stays safe under concurrent requests
import time                                  # Provides monotonic timestamps for accurate rate-limit windows
from collections import deque               # deque pops expired timestamps from the left in O(1) time
from contextlib import asynccontextmanager   # Lets us define startup/shutdown lifecycle code for FastAPI
from pathlib import Path                     # Object-oriented file paths that work cleanly on Windows and Linux
from typing import Literal                   # Restricts a string field to exact allowed values ("user" or "assistant")

# Third-party package imports:
from dotenv import load_dotenv               # Loads secret keys (GEMINI_API_KEY, etc.) from a local `.env` file
from fastapi import FastAPI, HTTPException, Request, status  # Web framework, HTTP error responses, incoming request metadata, status codes
from fastapi.concurrency import run_in_threadpool            # Runs synchronous blocking Gemini calls on a worker thread so FastAPI stays responsive
from fastapi.middleware.cors import CORSMiddleware           # Adds CORS headers so browsers let localhost:5173 / Vercel call this API
from fastapi.staticfiles import StaticFiles                # Serves built React frontend (`frontend/dist`) from this single server
from pydantic import BaseModel, Field, field_validator       # Validates incoming JSON request shapes and enforces string lengths

# Load `backend/.env` BEFORE importing `rag` so environment variables (like GEMINI_MODEL) are ready when `rag.py` loads.
# `Path(__file__).resolve().parent` gets the folder where `main.py` lives, regardless of where `uvicorn` is run from.
load_dotenv(Path(__file__).resolve().parent / ".env")

# Import our custom RAG pipeline functions and error classes from `rag.py`.
# `# noqa: E402` tells linters not to complain that this import appears after `load_dotenv(...)`.
from rag import MissingAPIKeyError, UpstreamLLMError, ask_rag, initialize_rag  # noqa: E402

# Configure standard INFO-level logging so startup & warning messages appear in terminal / Render logs.
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def _env_int(name: str, default: int) -> int:
    """Safely parse a positive integer environment variable with fallback to `default`."""
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        return max(1, int(raw))
    except ValueError:
        logger.warning("Invalid integer for %s=%r; using %d.", name, raw, default)
        return default


# Security & cost-protection limits:
MAX_INPUT_CHARS = 500                                                 # Maximum characters allowed in one visitor question
RATE_LIMIT_MAX = _env_int("RATE_LIMIT_MAX", 20)                       # Max requests allowed per IP within one window (default: 20)
RATE_LIMIT_WINDOW_SECONDS = _env_int("RATE_LIMIT_WINDOW_SECONDS", 60) # Sliding window length in seconds (default: 60s)
TRUST_PROXY_HEADERS = os.getenv("TRUST_PROXY_HEADERS", "false").strip().lower() in {"1", "true", "yes"}


class SlidingWindowRateLimiter:
    """Thread-safe per-IP sliding-window rate limiter with automatic stale-IP cleanup."""

    def __init__(self, max_requests: int, window_seconds: int, max_tracked_ips: int = 10000) -> None:
        # Store max quota, time window duration, and memory cap on tracked IPs.
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.max_tracked_ips = max_tracked_ips
        # Dictionary mapping each active visitor IP string -> deque of request timestamps.
        self._hits: dict[str, deque[float]] = {}
        # Thread lock prevents two simultaneous requests from modifying the map/queue at once.
        self._lock = threading.Lock()

    def _prune_ip(self, ip: str, cutoff: float) -> deque[float] | None:
        """Drop expired timestamps for `ip` and delete its key if no active hits remain."""
        timestamps = self._hits.get(ip)
        if timestamps is None:
            return None
        while timestamps and timestamps[0] <= cutoff:
            timestamps.popleft()
        if not timestamps:
            del self._hits[ip]
            return None
        return timestamps

    def _sweep_expired(self, cutoff: float) -> None:
        """Evict all IPs whose timestamps have expired so memory cannot grow unboundedly."""
        for ip in list(self._hits.keys()):
            self._prune_ip(ip, cutoff)

    def allow(self, client_ip: str) -> bool:
        """Check whether `client_ip` is allowed to make a request right now.
        Returns `True` and records the timestamp if under the limit, or `False` if rate-limited.
        """
        # `time.monotonic()` always moves forward steadily (unlike system wall clock which can jump).
        now = time.monotonic()
        # Any timestamp older than `cutoff` has expired outside the sliding window.
        cutoff = now - self.window_seconds

        with self._lock:
            # Periodically sweep expired IPs if the map grows large.
            if len(self._hits) > 1000:
                self._sweep_expired(cutoff)

            timestamps = self._prune_ip(client_ip, cutoff)
            if timestamps is not None and len(timestamps) >= self.max_requests:
                return False

            if timestamps is None:
                if len(self._hits) >= self.max_tracked_ips:
                    self._sweep_expired(cutoff)
                    if len(self._hits) >= self.max_tracked_ips:
                        return False
                timestamps = deque()
                self._hits[client_ip] = timestamps

            # Record the current request timestamp and allow it through.
            timestamps.append(now)
            return True


# Create a single shared rate-limiter instance used across all `/chat` requests.
rate_limiter = SlidingWindowRateLimiter(
    max_requests=RATE_LIMIT_MAX,
    window_seconds=RATE_LIMIT_WINDOW_SECONDS,
)


def _get_allowed_origins() -> list[str]:
    """Build the list of frontend URLs permitted by CORS.
    Includes local Vite dev URLs unless running in production with explicit `ALLOWED_ORIGINS`.
    """
    raw = os.getenv("ALLOWED_ORIGINS", "")
    origins: set[str] = set()
    # Split comma-separated URLs from `.env`, trim spaces, and strip trailing `/` (CORS expects exact origin).
    for item in raw.split(","):
        cleaned = item.strip().rstrip("/")
        if cleaned:
            origins.add(cleaned)

    is_prod = os.getenv("ENVIRONMENT", "").strip().lower() == "production"
    if not (is_prod and origins):
        origins.update({
            "http://localhost:8000",
            "http://127.0.0.1:8000",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        })
    return sorted(origins)


def _get_client_ip(request: Request) -> str:
    """Safely extract the visitor's IP address for rate limiting.
    Trusts `X-Forwarded-For` only when `TRUST_PROXY_HEADERS=true` (e.g. behind Render's proxy)
    and uses the validated rightmost proxy-appended address so callers cannot spoof leftmost entries.
    """
    if TRUST_PROXY_HEADERS:
        forwarded = request.headers.get("x-forwarded-for", "")
        if forwarded:
            candidate = forwarded.split(",")[-1].strip()
            try:
                return str(ipaddress.ip_address(candidate))
            except ValueError:
                pass
    # Fall back to the direct socket IP when running locally or if proxy header is absent/invalid.
    return request.client.host if request.client else "unknown"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """FastAPI lifecycle handler: runs once on startup (before `yield`) and shutdown (after `yield`)."""
    # Load `profile.txt`, chunk it, and load/build embeddings in a background thread at server startup.
    await run_in_threadpool(initialize_rag)
    yield  # Control returns to FastAPI while the server stays running


# Create the main FastAPI application instance with metadata (visible at `/docs`) and startup lifespan.
app = FastAPI(
    title="Portfolio AI Assistant API",
    version="1.0.0",
    lifespan=lifespan,
)

# Attach CORS middleware so browsers permit requests from our Vite/deployed frontend to this backend.
app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_allowed_origins(),  # Allowed frontend domains
    allow_credentials=False,               # Cookies/auth headers aren't used, so keep credentials disabled
    allow_methods=["GET", "POST", "OPTIONS"],  # Only allow methods our API needs (`OPTIONS` is for browser preflight)
    allow_headers=["Content-Type"],        # Allow JSON Content-Type header
)


class ChatHistoryItem(BaseModel):
    """Schema for one past message inside the optional `history` list sent by the frontend."""

    role: Literal["user", "assistant"]                     # Must strictly be "user" or "assistant"
    text: str = Field(..., min_length=1, max_length=1000)  # Past message text (required, 1–1000 chars)


class ChatRequest(BaseModel):
    """Schema validating the incoming JSON body for `POST /chat`."""

    message: str = Field(..., min_length=1, max_length=MAX_INPUT_CHARS)  # Visitor question (required, max 500 chars)
    history: list[ChatHistoryItem] = Field(default_factory=list, max_length=10)  # Optional prior turns (max 10 turns)

    @field_validator("message")
    @classmethod
    def strip_and_validate_message(cls, value: str) -> str:
        """Trim surrounding whitespace and reject blank/space-only questions."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty.")
        return cleaned


class ChatResponse(BaseModel):
    """Schema defining the JSON response returned by `POST /chat`."""

    reply: str  # Concise assistant answer generated from `profile.txt`


@app.get("/health")
async def health_check() -> dict[str, str]:
    """Health-check endpoint called by Render or local tests to confirm the server is awake."""
    return {"status": "ok"}


@app.post("/chat", response_model=ChatResponse)
async def chat(payload: ChatRequest, request: Request) -> ChatResponse:
    """Main chat endpoint: checks rate limits, runs RAG + Gemini in a worker thread, and returns `{reply}`."""
    # Step 1: Identify caller IP and enforce per-IP rate limit.
    client_ip = _get_client_ip(request)
    if not rate_limiter.allow(client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Please wait a minute before sending more questions.",
        )

    # Step 2: Convert Pydantic history items into plain Python dicts for `rag.ask_rag()`.
    history_dicts = [item.model_dump() for item in payload.history]

    # Step 3: Run the synchronous RAG + Gemini request in a threadpool so async FastAPI isn't blocked.
    try:
        reply = await run_in_threadpool(ask_rag, payload.message, history_dicts)
    except MissingAPIKeyError as exc:
        # Return HTTP 503 (Service Unavailable) if the server owner hasn't added `GEMINI_API_KEY` yet.
        logger.error("%s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI assistant is not configured yet (missing GEMINI_API_KEY).",
        ) from exc
    except UpstreamLLMError as exc:
        # Return HTTP 502 (Bad Gateway) if Google Gemini API returned an error or network failure.
        logger.exception("Gemini call failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to reach the AI model right now. Please try again shortly.",
        ) from exc
    except Exception as exc:
        # Any other unexpected failure (for example a missing profile.txt): log it and return a clean error, not a raw crash.
        logger.exception("Unexpected error while handling /chat")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Something went wrong on the server. Please try again shortly.",
        ) from exc

    # Step 4: Return the validated `{"reply": "..."}` JSON payload.
    return ChatResponse(reply=reply)


# Serve the built React app (`frontend/dist`) from `/` when present so one server runs both frontend and API.
# Mounted AFTER `/health` and `/chat` so API routes and `/docs` always match before static files.
FRONTEND_DIST_DIR = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if FRONTEND_DIST_DIR.is_dir():
    app.mount("/", StaticFiles(directory=FRONTEND_DIST_DIR, html=True), name="frontend")
