import { useEffect, useRef, useState } from "react";
import { AlertCircle, BookOpen, Menu, Send, Loader2 } from "lucide-react";
import {
  deleteConversation,
  fetchConversation,
  fetchConversations,
  sendChatMessage,
} from "./api/client";
import Sidebar from "./components/Sidebar";
import LanguageSelector from "./components/LanguageSelector";
import ChatMessage from "./components/ChatMessage";
import EmptyState from "./components/EmptyState";

const ACTIVE_CHAT_STORAGE_KEY = "ai_study_buddy_active_conversation_id";

export default function App() {
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("chat") || localStorage.getItem(ACTIVE_CHAT_STORAGE_KEY) || null;
  });
  const [messages, setMessages] = useState([]);
  const [language, setLanguage] = useState("english");
  const [input, setInput] = useState("");

  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  // Keep URL and localStorage in sync with activeConversationId so refresh preserves chat
  useEffect(() => {
    const url = new URL(window.location.href);
    if (activeConversationId) {
      localStorage.setItem(ACTIVE_CHAT_STORAGE_KEY, activeConversationId);
      url.searchParams.set("chat", activeConversationId);
    } else {
      localStorage.removeItem(ACTIVE_CHAT_STORAGE_KEY);
      url.searchParams.delete("chat");
    }
    window.history.replaceState({}, "", url.toString());
  }, [activeConversationId]);

  // Load conversation list on mount
  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      setLoadingHistory(true);
      try {
        const list = await fetchConversations();
        if (!cancelled) {
          setConversations(list);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to load conversation history.");
        }
      } finally {
        if (!cancelled) {
          setLoadingHistory(false);
        }
      }
    }

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load messages whenever activeConversationId changes
  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    async function loadMessages() {
      setLoadingMessages(true);
      setError("");
      try {
        const detail = await fetchConversation(activeConversationId);
        if (!cancelled) {
          setMessages(detail.messages || []);
          if (detail.language === "english" || detail.language === "roman_urdu") {
            setLanguage(detail.language);
          }
        }
      } catch (err) {
        if (!cancelled) {
          // If saved conversation no longer exists, reset cleanly
          setActiveConversationId(null);
          setMessages([]);
          setError(err.message || "Could not load the selected conversation.");
        }
      } finally {
        if (!cancelled) {
          setLoadingMessages(false);
        }
      }
    }

    loadMessages();
    return () => {
      cancelled = true;
    };
  }, [activeConversationId]);

  // Scroll to bottom when messages or typing state change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function refreshConversationList() {
    try {
      const list = await fetchConversations();
      setConversations(list);
    } catch {
      // Non-fatal; list will sync on next action
    }
  }

  function handleNewChat() {
    setActiveConversationId(null);
    setMessages([]);
    setError("");
    textareaRef.current?.focus();
  }

  async function handleDeleteConversation(id) {
    setError("");
    try {
      await deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        setActiveConversationId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(err.message || "Failed to delete conversation.");
    }
  }

  async function handleSend(customText = null, customLanguage = null) {
    const textToSend = (customText ?? input).trim();
    const langToUse = customLanguage ?? language;

    if (!textToSend || sending) return;

    if (customLanguage) {
      setLanguage(customLanguage);
    }

    setError("");
    if (!customText) {
      setInput("");
    }

    const tempUserMsg = {
      id: `temp-${Date.now()}`,
      conversation_id: activeConversationId || "new",
      role: "user",
      content: textToSend,
      language: langToUse,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMsg]);
    setSending(true);

    try {
      const res = await sendChatMessage({
        message: textToSend,
        conversationId: activeConversationId,
        language: langToUse,
      });

      // Replace optimistic message with persisted DB records
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempUserMsg.id),
        res.user_message,
        res.assistant_message,
      ]);

      if (!activeConversationId) {
        setActiveConversationId(res.conversation_id);
      }

      await refreshConversationList();
    } catch (err) {
      // Remove optimistic message and restore input so user can retry
      setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
      if (!customText) {
        setInput(textToSend);
      }
      setError(err.message || "Failed to get a response from AI Study Buddy.");
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  const activeConv = conversations.find((c) => c.id === activeConversationId);

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 overflow-hidden">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={(id) => setActiveConversationId(id)}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
        loadingHistory={loadingHistory}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
              aria-label="Open conversation history"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-5 h-5 text-indigo-600 shrink-0 lg:hidden" />
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                  {activeConv ? activeConv.title : "New Study Session"}
                </h2>
                <p className="text-[11px] text-slate-500 hidden sm:block">
                  Ask academic questions & follow-ups in English or Roman Urdu
                </p>
              </div>
            </div>
          </div>

          <LanguageSelector
            language={language}
            onChange={setLanguage}
            disabled={sending}
          />
        </header>

        {/* Error Banner */}
        {error && (
          <div className="bg-rose-50 border-b border-rose-200 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm text-rose-700">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError("")}
              className="text-rose-500 hover:text-rose-800 font-medium cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Messages Container */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          {loadingMessages ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-500 gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Loading conversation...</span>
            </div>
          ) : messages.length === 0 ? (
            <EmptyState
              onSelectPrompt={(text, promptLang) => handleSend(text, promptLang)}
            />
          ) : (
            <div className="max-w-3xl mx-auto space-y-5">
              {messages.map((msg) => (
                <ChatMessage key={msg.id} message={msg} />
              ))}

              {sending && (
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Loader2 className="w-4 h-4 animate-spin" />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-3 text-sm text-slate-500 shadow-2xs">
                    {language === "roman_urdu"
                      ? "AI Study Buddy jawab likh raha hai..."
                      : "AI Study Buddy is thinking..."}
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        {/* Message Input Footer */}
        <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 py-3.5 shrink-0">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-2.5 bg-slate-50 border border-slate-300 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 rounded-2xl px-3.5 py-2.5 transition-all">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={sending}
                placeholder={
                  language === "roman_urdu"
                    ? "Apna sawal Roman Urdu mein likhein... (Enter to send)"
                    : "Ask an academic question... (Enter to send, Shift+Enter for new line)"
                }
                className="flex-1 bg-transparent resize-none text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none max-h-36 py-1"
              />
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={!input.trim() || sending}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-300 text-white text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-center text-slate-400">
              AI Study Buddy can make mistakes. Always double-check important academic facts.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
