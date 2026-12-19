import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import {
  ArrowUp,
  Bot,
  Check,
  Code2,
  Copy,
  Lightbulb,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  X
} from "lucide-react";

const STORAGE_KEY = "alfiya-ai-chats-v1";
const MAX_MESSAGE_LENGTH = 8000;

const suggestions = [
  {
    icon: Code2,
    title: "Write some code",
    description: "Help me build a React application",
    prompt: "Help me build a React application. Explain the code step by step."
  },
  {
    icon: Lightbulb,
    title: "Explain something",
    description: "Teach me a difficult topic simply",
    prompt: "Explain a difficult technical topic in simple words with examples."
  },
  {
    icon: MessageSquare,
    title: "Improve my writing",
    description: "Make my writing clear and professional",
    prompt: "Help me improve my writing and communication skills."
  },
  {
    icon: Sparkles,
    title: "Explore an idea",
    description: "Brainstorm something creative",
    prompt: "Help me brainstorm some interesting and creative project ideas."
  }
];

function createId() {
  return globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function createChat() {
  return {
    id: createId(),
    title: "New conversation",
    messages: [],
    previousInteractionId: null,
    updatedAt: Date.now()
  };
}

function loadChats() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

    if (!Array.isArray(saved)) {
      return [];
    }

    return saved
      .filter((chat) => chat && typeof chat.id === "string")
      .map((chat) => ({
        id: chat.id,
        title:
          typeof chat.title === "string"
            ? chat.title
            : "New conversation",
        messages: Array.isArray(chat.messages)
          ? chat.messages.filter(
              (message) =>
                message &&
                typeof message.content === "string" &&
                ["user", "assistant"].includes(message.role)
            )
          : [],
        previousInteractionId:
          typeof chat.previousInteractionId === "string"
            ? chat.previousInteractionId
            : null,
        updatedAt: Number(chat.updatedAt) || Date.now()
      }));
  } catch {
    return [];
  }
}

function loadInitialState() {
  const saved = loadChats();
  const chats = saved.length ? saved : [createChat()];

  return {
    chats,
    activeChatId: chats[0].id
  };
}

function formatChatDate(timestamp) {
  const date = new Date(timestamp);
  const today = new Date();

  const isToday = date.toDateString() === today.toDateString();

  return isToday
    ? date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
      })
    : date.toLocaleDateString([], {
        month: "short",
        day: "numeric"
      });
}

function MessageItem({ message }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <article className={`message-row ${isUser ? "user-row" : ""}`}>
      <div className={`message-avatar ${isUser ? "user-avatar" : ""}`}>
        {isUser ? <span>U</span> : <Sparkles size={19} />}
      </div>

      <div className="message-main">
        <div className="message-heading">
          <span>{isUser ? "You" : "Friday"}</span>

          {!isUser && (
            <button
              className="copy-button"
              onClick={copyMessage}
              title="Copy response"
              aria-label="Copy response"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          )}
        </div>

        <div
          className={`message-content ${
            message.isError ? "error-message" : ""
          }`}
        >
          {isUser ? (
            <p className="user-message-text">{message.content}</p>
          ) : (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {message.content}
            </ReactMarkdown>
          )}
        </div>
      </div>
    </article>
  );
}

function TypingIndicator() {
  return (
    <article className="message-row">
      <div className="message-avatar">
        <Sparkles size={19} />
      </div>

      <div className="message-main">
        <div className="message-heading">
          <span>Friday</span>
          <span className="thinking-label">Thinking</span>
        </div>

        <div className="typing-indicator" aria-label="Friday is responding">
          <span />
          <span />
          <span />
        </div>
      </div>
    </article>
  );
}

export default function App() {
  const [initialState] = useState(loadInitialState);

  const [chats, setChats] = useState(initialState.chats);
  const [activeChatId, setActiveChatId] = useState(
    initialState.activeChatId
  );

  const [input, setInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [sendingChatId, setSendingChatId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const textareaRef = useRef(null);
  const messagesEndRef = useRef(null);
  const SERVER_UNAVAILABLE_MESSAGE = "Friday is temporarily unavailable. Please make sure the server is running and try again.";

  const activeChat =
    chats.find((chat) => chat.id === activeChatId) || chats[0];

  const isLoading = sendingChatId !== null;
  const activeChatIsLoading = sendingChatId === activeChat?.id;

  // Keep conversation history in this browser.
  useEffect(() => {
    try {
      const recentChats = chats.slice(0, 30).map((chat) => ({
        ...chat,
        messages: chat.messages.slice(-80)
      }));

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(recentChats)
      );
    } catch (error) {
      console.warn("Could not save chat history:", error);
    }
  }, [chats]);

  // Scroll to the latest message.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end"
    });
  }, [activeChat?.messages, activeChatIsLoading]);

  // Keep the selected chat valid.
  useEffect(() => {
    if (!chats.some((chat) => chat.id === activeChatId) && chats[0]) {
      setActiveChatId(chats[0].id);
    }
  }, [chats, activeChatId]);

  function updateChat(chatId, updater) {
    setChats((currentChats) =>
      currentChats.map((chat) =>
        chat.id === chatId ? updater(chat) : chat
      )
    );
  }

  function startNewChat() {
    const chat = createChat();

    setChats((currentChats) => [chat, ...currentChats]);
    setActiveChatId(chat.id);
    setInput("");
    setSearchTerm("");
    setSidebarOpen(false);
    resetTextarea();
  }

  function selectChat(chatId) {
    setActiveChatId(chatId);
    setInput("");
    setSidebarOpen(false);
    resetTextarea();
  }

  function deleteChat(chatId) {
    if (sendingChatId === chatId) {
      return;
    }

    const remaining = chats.filter((chat) => chat.id !== chatId);

    if (remaining.length === 0) {
      const freshChat = createChat();
      setChats([freshChat]);
      setActiveChatId(freshChat.id);
      setInput("");
      return;
    }

    setChats(remaining);

    if (activeChatId === chatId) {
      setActiveChatId(remaining[0].id);
      setInput("");
    }
  }

  function clearCurrentChat() {
    if (!activeChat || sendingChatId === activeChat.id) {
      return;
    }

    updateChat(activeChat.id, (chat) => ({
      ...chat,
      title: "New conversation",
      messages: [],
      previousInteractionId: null,
      updatedAt: Date.now()
    }));
  }

  function resetTextarea() {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }

  function handleInputChange(event) {
    const value = event.target.value;

    if (value.length > MAX_MESSAGE_LENGTH) {
      return;
    }

    setInput(value);

    event.target.style.height = "auto";
    event.target.style.height =
      `${Math.min(event.target.scrollHeight, 180)}px`;
  }

  async function sendMessage(messageText = input) {
    const text = messageText.trim();

    if (!text || !activeChat || isLoading) {
      return;
    }

    const chatId = activeChat.id;
    const previousInteractionId = activeChat.previousInteractionId;


    const userMessage = {
      id: createId(),
      role: "user",
      content: text,
      createdAt: Date.now()
    };

    const title =
      activeChat.messages.length === 0
        ? text.slice(0, 36) + (text.length > 36 ? "..." : "")
        : activeChat.title;

    updateChat(chatId, (chat) => ({
      ...chat,
      title,
      messages: [...chat.messages, userMessage],
      updatedAt: Date.now()
    }));

    setInput("");
    resetTextarea();
    setSendingChatId(chatId);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: text,
          previousInteractionId
        })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.error || "Something went wrong. Please try again."
        );
      }

      const assistantMessage = {
        id: createId(),
        role: "assistant",
        content: data.reply || "I don't have a response right now.",
        createdAt: Date.now()
      };

      updateChat(chatId, (chat) => ({
        ...chat,
        previousInteractionId:
          data.interactionId || chat.previousInteractionId,
        messages: [...chat.messages, assistantMessage],
        updatedAt: Date.now()
      }));
    } catch (error) {
      console.error("Chat request failed:", error);

      const isNetworkError = error instanceof TypeError;

      const errorMessage = isNetworkError
        ? SERVER_UNAVAILABLE_MESSAGE
        : error.message || "Something went wrong. Please try again.";


      updateChat(chatId, (chat) => ({
        ...chat,
        messages: [
          ...chat.messages,
          {
            id: createId(),
            role: "assistant",
            content: errorMessage || "Unable to connect to Friday.",
            isError: true,
            createdAt: Date.now()
          }
        ],
        updatedAt: Date.now()
      }));
    } finally {
      setSendingChatId(null);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage();
  }

  function handleKeyDown(event) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      sendMessage();
    }
  }

  const filteredChats = chats
    .filter((chat) => {
      const firstMessage = chat.messages[0]?.content || "";
      const searchableText = `${chat.title} ${firstMessage}`.toLowerCase();

      return searchableText.includes(searchTerm.toLowerCase());
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <button
          className="mobile-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Sparkles size={21} />
          </div>

          <div className="brand-text">
            <span className="brand-name">Friday</span>
            <span className="brand-subtitle">AI ASSISTANT</span>
          </div>

          <button
            className="icon-button sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={19} />
          </button>
        </div>

        <button className="new-chat-button" onClick={startNewChat}>
          <Plus size={19} />
          <span>New conversation</span>
        </button>

        <div className="sidebar-search">
          <Search size={17} />
          <input
            type="text"
            placeholder="Search conversations"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>

        <div className="history-heading">RECENT CONVERSATIONS</div>

        <div className="history-list">
          {filteredChats.length === 0 ? (
            <div className="no-history">
              {searchTerm
                ? "No conversations found."
                : "Your conversations will appear here."}
            </div>
          ) : (
            filteredChats.map((chat) => (
              <div
                key={chat.id}
                className={`history-item ${
                  chat.id === activeChatId ? "history-active" : ""
                }`}
              >
                <button
                  className="history-select"
                  onClick={() => selectChat(chat.id)}
                  title={chat.title}
                >
                  <MessageSquare size={16} />

                  <span className="history-title">{chat.title}</span>

                  <span className="history-time">
                    {formatChatDate(chat.updatedAt)}
                  </span>
                </button>

                <button
                  className="history-delete"
                  onClick={() => deleteChat(chat.id)}
                  disabled={sendingChatId === chat.id}
                  aria-label={`Delete ${chat.title}`}
                  title="Delete conversation"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="sidebar-footer">
          <div className="footer-avatar">
            <Bot size={20} />
          </div>

          <div className="footer-user-text">
            <strong>Friday AI</strong>
            <span>Your AI companion</span>
          </div>

          <span className="online-dot" />
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu size={21} />
            </button>

            <div>
              <div className="topbar-eyebrow">YOUR AI SPACE</div>
              <h1>{activeChat?.title || "New conversation"}</h1>
            </div>
          </div>

          <div className="topbar-right">
            <div className="connection-status">
              <span className="status-dot" />
              Gemini connected
            </div>

            <button
              className="icon-button clear-button"
              onClick={clearCurrentChat}
              disabled={
                !activeChat?.messages.length ||
                sendingChatId === activeChat?.id
              }
              title="Clear this conversation"
              aria-label="Clear this conversation"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </header>

        <section className="chat-scroll-area">
          {activeChat?.messages.length === 0 ? (
            <div className="welcome-screen">
              <div className="welcome-orb">
                <div className="orb-inner">
                  <Sparkles size={34} />
                </div>
              </div>

              <div className="welcome-label">
                <span className="welcome-label-dot" />
                Friday AI IS READY
              </div>

              <h2>
                Hey there,
                <br />
                <span>what's on your mind?</span>
              </h2>

              <p className="welcome-description">
                Ask me anything, explore ideas, write code, or just have
                a conversation. Let's make something great together.
              </p>

              <div className="suggestion-grid">
                {suggestions.map((suggestion) => {
                  const Icon = suggestion.icon;

                  return (
                    <button
                      key={suggestion.title}
                      className="suggestion-card"
                      onClick={() => setInput(suggestion.prompt)}
                    >
                      <div className="suggestion-icon">
                        <Icon size={19} />
                      </div>

                      <div className="suggestion-text">
                        <strong>{suggestion.title}</strong>
                        <span>{suggestion.description}</span>
                      </div>

                      <ArrowUp size={15} className="suggestion-arrow" />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="messages-container">
              <div className="conversation-intro">
                <span className="conversation-intro-line" />
                <span>YOUR CONVERSATION WITH Friday</span>
                <span className="conversation-intro-line" />
              </div>

              {activeChat.messages.map((message) => (
                <MessageItem key={message.id} message={message} />
              ))}

              {activeChatIsLoading && <TypingIndicator />}

              <div ref={messagesEndRef} />
            </div>
          )}
        </section>

        <footer className="composer-section">
          <form className="composer" onSubmit={handleSubmit}>
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Message Friday..."
              maxLength={MAX_MESSAGE_LENGTH}
              aria-label="Message Friday"
              disabled={isLoading}
            />

            <div className="composer-bottom">
              <div className="composer-hint">
                <span className="keyboard-hint">↵</span>
                <span>Enter to send</span>
                <span className="hint-divider">·</span>
                <span>Shift + Enter for new line</span>
              </div>

              <div className="composer-actions">
                <span className="character-count">
                  {input.length}/{MAX_MESSAGE_LENGTH}
                </span>

                <button
                  type="submit"
                  className="send-button"
                  disabled={!input.trim() || isLoading}
                  aria-label="Send message"
                  title="Send message"
                >
                  {isLoading ? (
                    <span className="send-loader" />
                  ) : (
                    <Send size={18} />
                  )}
                </button>
              </div>
            </div>
          </form>

          <p className="disclaimer">
            <Sparkles size={12} />
            Friday can make mistakes. Check important information.
          </p>
        </footer>
      </main>
    </div>
  );
}