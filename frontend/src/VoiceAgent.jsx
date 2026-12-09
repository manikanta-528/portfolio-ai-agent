// ===== frontend/src/VoiceAgent.jsx =====
// Floating AI chat & voice assistant widget rendered in the bottom-right corner of the page.

// React hooks:
// - useState: stores UI state that triggers a re-render when updated.
// - useRef: stores a mutable reference (DOM element or object) without triggering a re-render.
// - useEffect: runs side effects (scrolling, syncing refs, cleanup) after rendering.
import { useEffect, useRef, useState } from "react";
import { Bot, Mic, Send, Volume2, VolumeX, X } from "lucide-react";

// Backend base URL:
// - Reads `VITE_API_URL` from `.env` if set.
// - During Vite dev (`npm run dev`), falls back to `http://localhost:8000`.
// - In production / single-server builds served by FastAPI, defaults to `""` (same-origin `/health` and `/chat`).
// - `.replace(/\/+$/, "")` strips any accidental trailing slash so `${API_URL}/chat` never becomes `//chat`.
const API_URL = (
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:8000" : "")
).replace(/\/+$/, "");

// Maximum characters allowed in one user question and in each history entry (matches backend Pydantic limits).
const MAX_MESSAGE_LENGTH = 500;
const MAX_HISTORY_CHARS = 1000;

// Cold-start timings in milliseconds:
// - SLOW_WAKE_MS: shows a friendly wake-up note if a cold-start backend hasn't replied after 4s.
// - REQUEST_TIMEOUT_MS: 65s gives free-tier Render backends up to a minute to wake from sleep.
const SLOW_WAKE_MS = 4000;
const REQUEST_TIMEOUT_MS = 65000;

// Quick starter questions shown inside the chat before the user sends a message.
const QUICK_PROMPTS = [
  "What are his top projects?",
  "What AI & LLM skills does he have?",
  "Tell me about his internships.",
];

// Check if the browser supports the Web Speech API:
// - `SpeechRec`: Speech-to-Text (`webkitSpeechRecognition` in Chrome/Edge, `SpeechRecognition` standard).
// - `SpeechSynth`: Text-to-Speech (`window.speechSynthesis` reads assistant replies aloud).
// - `typeof window !== "undefined"` prevents crashes if evaluated outside a browser.
const SpeechRec =
  typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const SpeechSynth = typeof window !== "undefined" ? window.speechSynthesis || null : null;

/**
 * Floating chat and voice assistant component.
 * Sends queries to `POST ${API_URL}/chat` and optionally reads assistant replies aloud.
 */
export default function VoiceAgent() {
  // UI states: [currentValue, setterFunction] = useState(initialValue)
  const [open, setOpen] = useState(false);           // Controls whether the chat window is open (`true`) or closed (`false`)
  const [showGreeting, setShowGreeting] = useState(true); // Controls visibility of the initial greeting bubble next to the FAB
  const [input, setInput] = useState("");            // Stores what the user is currently typing in the input box
  const [listening, setListening] = useState(false); // `true` while microphone speech recognition is active
  const [busy, setBusy] = useState(false);           // `true` while waiting for backend reply (disables duplicate sends & shows thinking state)
  const [slowWake, setSlowWake] = useState(false);   // `true` if a request takes >4s (signals backend cold-start wake-up)
  const [speaking, setSpeaking] = useState(false);   // `true` while Web Speech synthesis is actively reading a reply aloud
  const [speakReplies, setSpeakReplies] = useState(true); // Speaks new replies aloud after user sends a query (never autoplays on page load)
  const [messages, setMessages] = useState([         // Array of chat message objects: `{ role: "assistant" | "user", text: string }`
    {
      role: "assistant",
      text: "Hi! I'm Manikanta's AI assistant. Ask me if you want to know about him.",
    },
  ]);

  // Refs persist across renders without causing re-renders when `.current` changes:
  const recRef = useRef(null);          // Stores the active SpeechRecognition object so we can call `.stop()` later
  const endRef = useRef(null);          // Attached to an empty <div> at the bottom of the chat list so we can scroll to it
  const busyRef = useRef(false);        // Mirrors `busy` so async voice callbacks always read the latest value
  const speakRef = useRef(true);        // Mirrors `speakReplies` so async fetch callbacks know if audio was muted mid-request
  const messagesRef = useRef(messages); // Mirrors `messages` so voice callbacks can send up-to-date conversation history
  const openRef = useRef(false);        // Mirrors `open` so a late reply is not spoken aloud after the panel was closed
  const speechIdRef = useRef(0);        // Monotonic ID preventing stale utterance `onend` events from clearing `speaking` early

  // Side effects 1-3: Keep refs synchronized with their matching React states.
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    speakRef.current = speakReplies;
  }, [speakReplies]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  // Side effect 4: Smoothly scroll the chat window down whenever a new message or status indicator appears.
  useEffect(() => {
    // `?.` (optional chaining) safely skips when the panel is closed (`endRef.current` is null).
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy, slowWake, listening, speaking]);

  // Side effect 5: Silently ping `/health` on page load so sleeping backends start waking before the user asks a question.
  useEffect(() => {
    fetch(`${API_URL}/health`, { method: "GET" }).catch(() => {});
  }, []);

  // Side effect 6: Close the chat panel cleanly when the user presses Escape while it is open.
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") closeAssistant();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Side effect 7: Cleanup on unmount (`[]` means run cleanup only when component is removed).
  // Stops any active microphone session and cancels any ongoing spoken audio.
  useEffect(() => {
    return () => {
      recRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  /**
   * Stops any ongoing text-to-speech playback and clears the `"Speaking..."` indicator.
   */
  function stopSpeaking() {
    speechIdRef.current += 1;
    SpeechSynth?.cancel();
    setSpeaking(false);
  }

  /**
   * Speaks an assistant reply aloud using the browser's Web Speech API (`speechSynthesis`).
   * Does nothing if speech synthesis is unsupported or the user clicked Mute.
   * @param {string} text - Assistant reply text to read aloud.
   */
  function speak(text) {
    if (!SpeechSynth || !speakRef.current || !text) return;
    // Cancel any previous unfinished audio before speaking the newest reply.
    const speechId = ++speechIdRef.current;
    SpeechSynth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US"; // English voice pronunciation
    utterance.rate = 1.02;    // Slightly brisk natural speaking pace
    utterance.onstart = () => {
      if (speechIdRef.current === speechId) setSpeaking(true);
    };
    utterance.onend = () => {
      if (speechIdRef.current === speechId) setSpeaking(false);
    };
    utterance.onerror = () => {
      if (speechIdRef.current === speechId) setSpeaking(false);
    };
    setSpeaking(true);
    SpeechSynth.speak(utterance);
  }

  /**
   * Toggles spoken replies on or off; immediately stops any playing audio when muted.
   */
  function toggleSpeech() {
    setSpeakReplies((prev) => {
      const next = !prev;
      if (!next) stopSpeaking();
      return next;
    });
  }

  /**
   * Sends a question from text input, quick prompt chip, or voice input to `POST ${API_URL}/chat`.
   * @param {string} text - Raw input string from the user or microphone transcript.
   * @returns {Promise<void>} Resolves once the reply (or friendly fallback error) is added to `messages`.
   */
  async function send(text) {
    // Remove leading/trailing whitespace and cap at MAX_MESSAGE_LENGTH characters.
    const q = text.trim().slice(0, MAX_MESSAGE_LENGTH);

    // Guard clause: stop immediately if the message is empty or another request is already running.
    if (!q || busyRef.current) return;

    // Snapshot up to the last 10 prior turns BEFORE appending `q`, capping each at MAX_HISTORY_CHARS so `/chat` stays valid.
    const historySnapshot = messagesRef.current
      .slice(-10)
      // Skip our own error fallbacks so they are never sent to the backend as if the assistant had said them.
      .filter((m) => !m.isError && typeof m.text === "string" && m.text.trim().length > 0)
      .map((m) => ({ role: m.role, text: m.text.trim().slice(0, MAX_HISTORY_CHARS) }));

    // Lock sending right away, stop active speech/mic, add the user's message, clear input, and show thinking state.
    busyRef.current = true;
    recRef.current?.stop();
    stopSpeaking();
    // Functional update `(m) => [...m, newItem]` copies old messages (`...m`) into a new array (never mutate state directly).
    setMessages((m) => [...m, { role: "user", text: q }]);
    setInput("");
    setSlowWake(false);
    setBusy(true);

    // AbortController cancels `fetch` cleanly after REQUEST_TIMEOUT_MS; `slowTimer` surfaces the cold-start message after 4s.
    const controller = new AbortController();
    const slowTimer = setTimeout(() => setSlowWake(true), SLOW_WAKE_MS);
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      // Send the question + recent history as JSON to FastAPI's `/chat` endpoint.
      const res = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: q,
          history: historySnapshot,
        }),
        signal: controller.signal,
      });

      // Handle non-2xx HTTP error codes with specific tags so our catch block gives helpful feedback.
      if (!res.ok) {
        if (res.status === 422) {
          throw new Error("INVALID_INPUT");
        }
        if (res.status === 429) {
          throw new Error("RATE_LIMIT");
        }
        if (res.status === 502) {
          throw new Error("UPSTREAM_ERROR");
        }
        if (res.status === 503) {
          throw new Error("MISSING_CONFIG");
        }
        throw new Error(`HTTP_${res.status}`);
      }

      // Parse `{"reply": "..."}` JSON from FastAPI, display it, and read it aloud if unmuted.
      const data = await res.json();
      const reply = (data?.reply || "").trim() || "I received an empty response. Please try again.";
      setMessages((m) => [...m, { role: "assistant", text: reply }]);
      if (openRef.current) speak(reply); // Stay silent if the visitor closed the panel while waiting
    } catch (err) {
      // Friendly error messages when backend is offline, waking up (Render cold start), rate-limited, or missing API key.
      let fallback =
        "The AI assistant is waking up or currently offline. Please wait a few seconds and try again, or reach Manikanta at srisairavanam@gmail.com.";

      if (err?.message === "INVALID_INPUT") {
        fallback = "Please enter a shorter, non-empty message (up to 500 characters).";
      } else if (err?.message === "RATE_LIMIT") {
        fallback = "Too many questions sent in a short time — please wait a minute and try again.";
      } else if (err?.message === "UPSTREAM_ERROR") {
        fallback = "The AI service had a temporary hiccup reaching Gemini. Please try asking again in a moment.";
      } else if (err?.message === "MISSING_CONFIG") {
        fallback = "The backend API key is not configured yet. Add GEMINI_API_KEY in backend/.env.";
      }

      setMessages((m) => [...m, { role: "assistant", text: fallback, isError: true }]);
    } finally {
      // Always clear timers and unlock the chat input whether the request succeeded or failed.
      clearTimeout(slowTimer);
      clearTimeout(timeoutId);
      busyRef.current = false;
      setSlowWake(false);
      setBusy(false);
    }
  }

  /**
   * Starts or stops browser microphone speech-to-text recognition.
   * When the user finishes speaking, the recognized text is automatically passed to `send()`.
   */
  function toggleMic() {
    // Do nothing if the browser has no SpeechRecognition support.
    if (!SpeechRec) return;

    // If already listening, clicking the mic button stops recording and exits early.
    if (listening) {
      recRef.current?.stop();
      return;
    }

    // Stop any currently playing assistant voice before listening to the microphone.
    stopSpeaking();

    // Create and configure a new browser SpeechRecognition session.
    const rec = new SpeechRec();
    rec.lang = "en-US";         // Recognize English (US)
    rec.interimResults = false; // Only trigger `onresult` once a final phrase is ready (not word-by-word)

    // Event 1: Speech recognized -> safely extract transcript (`?? ""` defaults if missing) and send it.
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript ?? "";
      send(transcript);
    };
    // Event 2 & 3: Turn off the listening indicator and release the recognition reference when speech ends or errors.
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
    };
    rec.onerror = () => {
      recRef.current = null;
      setListening(false);
    };

    // Save the instance in `recRef` so it can be stopped on the next click or unmount.
    recRef.current = rec;

    try {
      setListening(true);
      rec.start(); // Prompts for microphone permission (first time) and begins listening
    } catch {
      // Reset listening flag if the browser blocks microphone access or throws synchronously.
      recRef.current = null;
      setListening(false);
    }
  }

  /**
   * Opens the chat panel and hides the initial greeting bubble.
   */
  function openAssistant() {
    setOpen(true);
    setShowGreeting(false);
  }

  /**
   * Closes the chat panel and stops any active microphone recording or spoken audio.
   */
  function closeAssistant() {
    setOpen(false);
    recRef.current?.stop();
    stopSpeaking();
  }

  // Live text status mirrored both in the panel header and chat stream for full text-only transparency.
  const statusLabel = listening
    ? "Listening..."
    : busy
      ? slowWake
        ? "Waking up..."
        : "Thinking..."
      : speaking
        ? "Speaking..."
        : "AI Assistant · Ask about Manikanta";

  return (
    <div className="agent">
      {/* 1. EXPANDED CHAT PANEL: rendered only when `open === true` */}
      {open && (
        <section className="agent-panel" aria-label="AI assistant">
          {/* Chat header bar with online status indicator, speaker mute button, and close ("X") button */}
          <header className="agent-head">
            <div className="agent-title">
              <span className="agent-avatar" aria-hidden="true">
                <Bot size={18} />
              </span>
              <div>
                <strong>Portfolio AI Assistant</strong>
                <small><span className="online-dot" aria-hidden="true" /> {statusLabel}</small>
              </div>
            </div>
            <div className="agent-head-actions">
              {/* Show audio mute/unmute toggle only if browser supports Web Speech synthesis */}
              {SpeechSynth && (
                <button
                  type="button"
                  onClick={toggleSpeech}
                  aria-label={speakReplies ? "Mute voice replies" : "Unmute voice replies"}
                  title={speakReplies ? "Voice replies on" : "Voice replies muted"}
                >
                  {speakReplies ? <Volume2 size={17} /> : <VolumeX size={17} />}
                </button>
              )}
              <button type="button" onClick={closeAssistant} aria-label="Close assistant">
                <X size={18} />
              </button>
            </div>
          </header>

          {/* Message history area (`aria-live="polite"` lets screen readers announce incoming replies) */}
          <div className="agent-msgs" aria-live="polite">
            {messages.map((m, i) => (
              // Applies `msg-assistant` or `msg-user` class to align left (assistant) vs right (user)
              <p key={i} className={`msg msg-${m.role}`}>
                {m.text}
              </p>
            ))}

            {/* Quick clickable starter questions shown before the user sends their first message */}
            {messages.length === 1 && !busy && (
              <div className="agent-prompts">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    type="button"
                    key={q}
                    className="prompt-chip"
                    onClick={() => send(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {/* Visible status states ("Thinking...", cold-start wake notice, "Listening...", "Speaking...") */}
            {busy && (
              <div className="msg msg-assistant agent-thinking" aria-label="Thinking">
                <span className="typing-dots" aria-hidden="true"><span /><span /><span /></span>
                <span>{slowWake ? "Waking up the assistant, this can take up to a minute." : "Thinking..."}</span>
              </div>
            )}
            {listening && <p className="msg msg-assistant agent-status">Listening...</p>}
            {speaking && !busy && !listening && <p className="msg msg-assistant agent-status">Speaking...</p>}
            {/* Scroll anchor kept at the very bottom */}
            <div ref={endRef} />
          </div>

          {/* Input bar: `e.preventDefault()` stops the browser from reloading the page on submit */}
          <form
            className="agent-form"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            {/* Microphone button: rendered only if browser supports SpeechRecognition; disabled while a reply is loading */}
            {SpeechRec && (
              <button
                type="button"
                className={`icon-btn ${listening ? "is-live" : ""}`}
                onClick={toggleMic}
                disabled={busy}
                aria-label={listening ? "Stop listening" : "Start voice input"}
              >
                <Mic size={18} />
              </button>
            )}

            {/* Controlled input: React state `input` holds the value and `onChange` updates it on every keystroke */}
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder="Ask about skills or projects..."
              aria-label="Message"
            />

            {/* Submit button: disabled when input is blank/spaces or while waiting for a response */}
            <button
              type="submit"
              className="icon-btn send"
              aria-label="Send message"
              disabled={!input.trim() || busy}
            >
              <Send size={18} />
            </button>
          </form>
        </section>
      )}

      {/* 2. GREETING BUBBLE: shown when chat is closed (`!open`) and user hasn't dismissed it (`showGreeting`) */}
      {!open && showGreeting && (
        <div className="agent-greet">
          <button type="button" onClick={openAssistant}>
            Hi! Ask my AI assistant about my work.
          </button>
          <button
            type="button"
            className="greet-x"
            onClick={() => setShowGreeting(false)}
            aria-label="Dismiss greeting"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* 3. FLOATING ACTION BUTTON (FAB): shown whenever the chat panel is closed (`!open`) */}
      {!open && (
        <button
          type="button"
          className="agent-fab"
          onClick={openAssistant}
          aria-label="Open AI assistant"
        >
          <Bot size={26} />
        </button>
      )}
    </div>
  );
}
