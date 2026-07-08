# AI Chatbot Web App (NVIDIA API)

A simple full-stack chatbot web application built for the **K-Hub Batch 2026-27
Junior Developer Intern** task. It lets a user hold a text conversation with
an AI using **NVIDIA's NIM API** (OpenAI-compatible), with real-time chat
history, session context, and the ability to start / view / delete past
conversations.

---

## Features

- **Web interface**: conversation history panel, text input + send button,
  real-time updates, "New Chat" option.
- **Backend**: Flask app that receives the user's message + conversation
  history, sends it to the NVIDIA API, and returns the response.
- **Chat history storage**: conversations are persisted to a local
  `conversations.json` file (no database setup required). Users can view or
  delete any past conversation from the sidebar.
- **Context retained within a session**: the full message history for a
  conversation is sent to the model on every turn, so the AI remembers what
  was said earlier in that chat.

---

## Project Structure

```
chatbot_project/
│
├── app.py                 # Python backend (Flask)
├── requirements.txt       # Python dependencies
├── README.md              # This file
├── .env.example            # Template for your API key config
├── conversations.json     # Auto-generated on first run — stores chat history
│
├── static/
│   ├── style.css           # Frontend styling
│   └── script.js           # Frontend logic
│
└── templates/
    └── index.html           # Frontend structure
```

---

## Setup

### 1. Requirements

- Python 3.9+
- A free NVIDIA API key from [build.nvidia.com](https://build.nvidia.com/)
  (create an account → any model page → "Get API Key")

### 2. Install dependencies

```bash
cd chatbot_project
python -m venv venv
source venv/bin/activate      # on Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 3. Configure your API key

Copy the example env file and fill in your key:

```bash
cp .env.example .env
```

Edit `.env`:

```
NVIDIA_API_KEY=nvapi-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
NVIDIA_MODEL=meta/llama-3.1-8b-instruct
FLASK_SECRET_KEY=any-random-string
```

You can swap `NVIDIA_MODEL` for any chat model listed on
[build.nvidia.com](https://build.nvidia.com/) (e.g.
`meta/llama-3.1-70b-instruct`, `mistralai/mixtral-8x7b-instruct-v0.1`).

### 4. Run the app

```bash
python app.py
```

Open **http://localhost:5000** in your browser.

---

## How it works

1. The browser sends the user's message + current `conversation_id` to
   `POST /api/chat`.
2. The Flask backend loads that conversation's message history from
   `conversations.json`, appends the new user message, and prepends a system
   prompt.
3. The full message list is sent to NVIDIA's OpenAI-compatible endpoint:
   `https://integrate.api.nvidia.com/v1/chat/completions`.
4. The AI's reply is appended to the stored history and returned to the
   browser, which renders it in the chat window in real time.
5. The sidebar (`GET /api/conversations`) lists all saved conversations by
   title and creation time; clicking one loads its full history
   (`GET /api/conversations/<id>`); the ✕ button deletes it
   (`DELETE /api/conversations/<id>`).

### API endpoints

| Method | Route                          | Purpose                              |
|--------|--------------------------------|---------------------------------------|
| GET    | `/`                              | Serves the chat web page              |
| GET    | `/api/conversations`             | List all conversations                |
| GET    | `/api/conversations/<id>`        | Get a single conversation's messages  |
| DELETE | `/api/conversations/<id>`        | Delete a conversation                 |
| POST   | `/api/conversations/new`         | Explicitly start a new conversation   |
| POST   | `/api/chat`                      | Send a message, get the AI's reply    |

---

## Notes on technical decisions

- **Storage**: chat history is stored in a flat `conversations.json` file
  rather than SQLite/MongoDB. For a small personal chatbot this avoids
  extra setup while still fully supporting view/delete of past chats; the
  storage layer (`load_data` / `save_data` in `app.py`) is isolated behind a
  few helper functions, so swapping in SQLite or MongoDB later only means
  rewriting those functions.
- **NVIDIA API**: NVIDIA's NIM `chat/completions` endpoint follows the same
  request/response schema as OpenAI's, so `app.py` can be pointed at any
  other OpenAI-compatible provider (Groq, OpenRouter, etc.) by changing
  `NVIDIA_API_URL`, `NVIDIA_API_KEY`, and `NVIDIA_MODEL`.
- **Context**: the entire conversation's message list is resent on every
  request (standard practice for stateless chat APIs) so the model has full
  context of the session.

---

## Possible extensions (bonus ideas)

- Persona/topic selection before starting a chat.
- Streaming responses (token-by-token) using `stream: true` in the API
  payload and Server-Sent Events.
- Deploying live (e.g. Render, Railway, PythonAnywhere).
- Search across past conversations.
- More graceful error handling / retry logic for API failures.
