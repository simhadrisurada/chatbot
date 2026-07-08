// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let currentConversationId = null;

// ---------------------------------------------------------------------------
// DOM references
// ---------------------------------------------------------------------------
const chatWindow = document.getElementById("chatWindow");
const emptyState = document.getElementById("emptyState");
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const conversationList = document.getElementById("conversationList");
const newChatBtn = document.getElementById("newChatBtn");
const currentTitle = document.getElementById("currentTitle");
const errorBanner = document.getElementById("errorBanner");

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
  loadConversationList();
  autoResizeTextarea();
});

chatForm.addEventListener("submit", handleSend);
newChatBtn.addEventListener("click", startNewConversation);
messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    handleSend(e);
  }
});
messageInput.addEventListener("input", autoResizeTextarea);

function autoResizeTextarea() {
  messageInput.style.height = "auto";
  messageInput.style.height = Math.min(messageInput.scrollHeight, 140) + "px";
}

// ---------------------------------------------------------------------------
// Conversation list (sidebar)
// ---------------------------------------------------------------------------
async function loadConversationList() {
  try {
    const res = await fetch("/api/conversations");
    const conversations = await res.json();
    renderConversationList(conversations);
  } catch (err) {
    console.error("Failed to load conversations", err);
  }
}

function renderConversationList(conversations) {
  conversationList.innerHTML = "";

  if (conversations.length === 0) {
    const hint = document.createElement("div");
    hint.className = "conv-title";
    hint.style.padding = "10px";
    hint.style.color = "var(--text-dim)";
    hint.textContent = "No conversations yet.";
    conversationList.appendChild(hint);
    return;
  }

  conversations.forEach((conv) => {
    const item = document.createElement("div");
    item.className =
      "conversation-item" + (conv.id === currentConversationId ? " active" : "");
    item.dataset.id = conv.id;

    const title = document.createElement("span");
    title.className = "conv-title";
    title.textContent = conv.title || "New Conversation";

    const delBtn = document.createElement("button");
    delBtn.className = "delete-btn";
    delBtn.textContent = "✕";
    delBtn.title = "Delete conversation";
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteConversation(conv.id);
    });

    item.appendChild(title);
    item.appendChild(delBtn);
    item.addEventListener("click", () => loadConversation(conv.id));

    conversationList.appendChild(item);
  });
}

async function deleteConversation(convId) {
  try {
    await fetch(`/api/conversations/${convId}`, { method: "DELETE" });
    if (convId === currentConversationId) {
      startNewConversation();
    }
    loadConversationList();
  } catch (err) {
    showError("Failed to delete conversation.");
  }
}

// ---------------------------------------------------------------------------
// Loading / switching conversations
// ---------------------------------------------------------------------------
async function loadConversation(convId) {
  try {
    const res = await fetch(`/api/conversations/${convId}`);
    if (!res.ok) throw new Error("Not found");
    const conv = await res.json();

    currentConversationId = conv.id;
    currentTitle.textContent = conv.title || "New Conversation";

    renderMessages(conv.messages);
    highlightActiveConversation();
  } catch (err) {
    showError("Failed to load conversation.");
  }
}

function startNewConversation() {
  currentConversationId = null;
  currentTitle.textContent = "New Conversation";
  chatWindow.innerHTML = "";
  chatWindow.appendChild(emptyState);
  emptyState.style.display = "flex";
  highlightActiveConversation();
}

function highlightActiveConversation() {
  document.querySelectorAll(".conversation-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.id === currentConversationId);
  });
}

// ---------------------------------------------------------------------------
// Rendering messages
// ---------------------------------------------------------------------------
function renderMessages(messages) {
  chatWindow.innerHTML = "";
  if (!messages || messages.length === 0) {
    chatWindow.appendChild(emptyState);
    emptyState.style.display = "flex";
    return;
  }
  messages.forEach((m) => appendMessageBubble(m.role, m.content));
  scrollToBottom();
}

function appendMessageBubble(role, content) {
  if (emptyState.parentNode === chatWindow) {
    emptyState.remove();
  }
  const bubble = document.createElement("div");
  bubble.className = `message ${role === "user" ? "user" : "assistant"}`;
  bubble.textContent = content;
  chatWindow.appendChild(bubble);
  scrollToBottom();
  return bubble;
}

function scrollToBottom() {
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function showError(msg) {
  errorBanner.textContent = msg;
  errorBanner.classList.remove("hidden");
  setTimeout(() => errorBanner.classList.add("hidden"), 5000);
}

// ---------------------------------------------------------------------------
// Sending messages
// ---------------------------------------------------------------------------
async function handleSend(e) {
  e.preventDefault();
  const text = messageInput.value.trim();
  if (!text) return;

  appendMessageBubble("user", text);
  messageInput.value = "";
  autoResizeTextarea();
  setSending(true);

  const typingBubble = document.createElement("div");
  typingBubble.className = "message typing";
  typingBubble.textContent = "Thinking...";
  chatWindow.appendChild(typingBubble);
  scrollToBottom();

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        conversation_id: currentConversationId,
      }),
    });

    const data = await res.json();
    typingBubble.remove();

    if (!res.ok) {
      showError(data.error || "Something went wrong.");
      return;
    }

    currentConversationId = data.conversation_id;
    if (data.title) currentTitle.textContent = data.title;

    appendMessageBubble("assistant", data.reply);
    loadConversationList();
  } catch (err) {
    typingBubble.remove();
    showError("Network error. Is the backend running?");
  } finally {
    setSending(false);
  }
}

function setSending(isSending) {
  sendBtn.disabled = isSending;
  sendBtn.textContent = isSending ? "..." : "Send";
}
