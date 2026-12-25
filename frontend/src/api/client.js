const DEFAULT_PROD_API_URL = "https://ai-study-buddy-f5xq.vercel.app";
const DEFAULT_LOCAL_API_URL = "http://localhost:8000";

const isLocalhost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  (isLocalhost ? DEFAULT_LOCAL_API_URL : DEFAULT_PROD_API_URL)
).replace(/\/+$/, "");

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (response.status === 204) {
    return null;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data?.detail ||
      (Array.isArray(data?.detail) ? data.detail[0]?.msg : null) ||
      `Request failed with status ${response.status}`;
    throw new Error(typeof message === "string" ? message : JSON.stringify(message));
  }

  return data;
}

export function fetchConversations() {
  return request("/api/conversations");
}

export function fetchConversation(conversationId) {
  return request(`/api/conversations/${conversationId}`);
}

export function createConversation(language = "english") {
  return request("/api/conversations", {
    method: "POST",
    body: JSON.stringify({ title: "New Study Chat", language }),
  });
}

export function deleteConversation(conversationId) {
  return request(`/api/conversations/${conversationId}`, {
    method: "DELETE",
  });
}

export function sendChatMessage({ message, conversationId, language }) {
  return request("/api/chat", {
    method: "POST",
    body: JSON.stringify({
      message,
      conversation_id: conversationId || null,
      language,
    }),
  });
}
