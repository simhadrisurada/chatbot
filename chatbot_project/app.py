"""
K-Hub Batch 2026-27 Junior Developer Intern Task
Chatbot Web Application - Backend (Flask)

Uses NVIDIA NIM API (OpenAI-compatible) to hold a text conversation with an AI.
Conversation history is stored in a local JSON file so users can view / delete
past conversations, and context is retained within a session.
"""

import os
import json
import uuid
from datetime import datetime

import requests
from flask import Flask, request, jsonify, render_template, session
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "dev-secret-key-change-me")

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
NVIDIA_API_KEY = os.environ.get("NVIDIA_API_KEY", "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")
NVIDIA_API_URL = "https://integrate.api.nvidia.com/v1/chat/completions"
NVIDIA_MODEL = os.environ.get("NVIDIA_MODEL", "meta/llama-3.1-8b-instruct")

DATA_FILE = os.path.join(os.path.dirname(__file__), "conversations.json")

SYSTEM_PROMPT = {
    "role": "system",
    "content": "You are a helpful, friendly AI assistant. Keep answers clear and concise."
}


# ---------------------------------------------------------------------------
# Storage helpers (simple JSON file storage)
# ---------------------------------------------------------------------------
def load_data():
    if not os.path.exists(DATA_FILE):
        return {}
    try:
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except (json.JSONDecodeError, FileNotFoundError):
        return {}


def save_data(data):
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


def create_conversation():
    data = load_data()
    conv_id = str(uuid.uuid4())
    data[conv_id] = {
        "id": conv_id,
        "title": "New Conversation",
        "created_at": datetime.utcnow().isoformat(),
        "messages": []  # list of {role, content}
    }
    save_data(data)
    return conv_id


def get_conversation(conv_id):
    data = load_data()
    return data.get(conv_id)


def update_conversation(conv_id, messages, title=None):
    data = load_data()
    if conv_id not in data:
        return
    data[conv_id]["messages"] = messages
    if title:
        data[conv_id]["title"] = title
    save_data(data)


def delete_conversation(conv_id):
    data = load_data()
    if conv_id in data:
        del data[conv_id]
        save_data(data)
        return True
    return False


def make_title(first_message):
    title = first_message.strip().replace("\n", " ")
    return (title[:40] + "...") if len(title) > 40 else title


# ---------------------------------------------------------------------------
# NVIDIA API call
# ---------------------------------------------------------------------------
def call_nvidia_api(messages):
    """
    Sends the conversation history to the NVIDIA NIM chat completions endpoint
    (OpenAI-compatible schema) and returns the assistant's reply text.
    """
    if not NVIDIA_API_KEY:
        raise RuntimeError(
            "NVIDIA_API_KEY is not set. Add it to your .env file. "
            "Get a free key at https://build.nvidia.com/"
        )

    headers = {
        "Authorization": f"Bearer {NVIDIA_API_KEY}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }

    payload = {
        "model": NVIDIA_MODEL,
        "messages": messages,
        "temperature": 0.6,
        "top_p": 0.9,
        "max_tokens": 1024,
        "stream": False,
    }

    response = requests.post(NVIDIA_API_URL, headers=headers, json=payload, timeout=60)

    if response.status_code != 200:
        raise RuntimeError(
            f"NVIDIA API error ({response.status_code}): {response.text}"
        )

    result = response.json()
    return result["choices"][0]["message"]["content"]


# ---------------------------------------------------------------------------
# Routes - Frontend
# ---------------------------------------------------------------------------
@app.route("/")
def index():
    return render_template("index.html")


# ---------------------------------------------------------------------------
# Routes - API
# ---------------------------------------------------------------------------
@app.route("/api/conversations", methods=["GET"])
def list_conversations():
    data = load_data()
    convs = [
        {"id": c["id"], "title": c["title"], "created_at": c["created_at"]}
        for c in data.values()
    ]
    convs.sort(key=lambda c: c["created_at"], reverse=True)
    return jsonify(convs)


@app.route("/api/conversations/<conv_id>", methods=["GET"])
def get_conversation_route(conv_id):
    conv = get_conversation(conv_id)
    if not conv:
        return jsonify({"error": "Conversation not found"}), 404
    return jsonify(conv)


@app.route("/api/conversations/<conv_id>", methods=["DELETE"])
def delete_conversation_route(conv_id):
    ok = delete_conversation(conv_id)
    if not ok:
        return jsonify({"error": "Conversation not found"}), 404
    return jsonify({"success": True})


@app.route("/api/conversations/new", methods=["POST"])
def new_conversation_route():
    conv_id = create_conversation()
    return jsonify({"conversation_id": conv_id})


@app.route("/api/chat", methods=["POST"])
def chat():
    body = request.get_json(force=True) or {}
    user_message = (body.get("message") or "").strip()
    conv_id = body.get("conversation_id")

    if not user_message:
        return jsonify({"error": "Message cannot be empty"}), 400

    # Create a conversation if none supplied / doesn't exist
    if not conv_id or not get_conversation(conv_id):
        conv_id = create_conversation()

    conv = get_conversation(conv_id)
    history = conv["messages"]  # [{role, content}, ...]

    history.append({"role": "user", "content": user_message})

    # Build the payload sent to the model: system prompt + full history
    api_messages = [SYSTEM_PROMPT] + history

    try:
        reply = call_nvidia_api(api_messages)
    except Exception as exc:  # noqa: BLE001
        return jsonify({"error": str(exc), "conversation_id": conv_id}), 500

    history.append({"role": "assistant", "content": reply})

    title = conv["title"]
    if title == "New Conversation":
        title = make_title(user_message)

    update_conversation(conv_id, history, title=title)

    return jsonify({
        "conversation_id": conv_id,
        "reply": reply,
        "title": title,
    })


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
