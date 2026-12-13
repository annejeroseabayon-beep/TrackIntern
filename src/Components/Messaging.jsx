import { useEffect, useState } from "react";
import { apiFetch } from "../api";

async function fetchMessages(conversationId) {
  const response = await apiFetch(
    `/api/conversations/${encodeURIComponent(conversationId)}/messages`
  );
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error || "Unable to load messages.");
  }
  if (!Array.isArray(data.messages)) {
    throw new Error("The server returned an invalid message list.");
  }

  return data.messages;
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export default function Messages({ otherUser, onBack }) {
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [conversationId, setConversationId] = useState("");
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const user = getStoredUser();
  const userId = user?.uid;
  const recipientUid = otherUser?.uid;

  useEffect(() => {
    let isMounted = true;

    async function openConversation() {
      setConversationId("");
      setMessages([]);
      setError("");
      const response = await fetch("/api/conversations", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientUid }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Unable to open conversation.");
      if (isMounted) setConversationId(data.id);
    }

    openConversation().catch((openError) => {
      if (isMounted) setError(openError.message || "Unable to open conversation.");
    });

    return () => {
      isMounted = false;
    };
  }, [recipientUid]);

  useEffect(() => {
    if (!conversationId) return undefined;
    let isMounted = true;

    async function loadMessages() {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        credentials: "same-origin",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Unable to load messages.");
      if (isMounted) setMessages(Array.isArray(data?.messages) ? data.messages : []);
    }

    const refresh = () => {
      loadMessages().catch((loadError) => {
        if (isMounted) setError(loadError.message || "Unable to load messages.");
      });
    };
    refresh();
    const timer = setInterval(refresh, 3000);
export default function Messages({
  conversationId,
  currentUserId,
  otherUser,
  onBack,
}) {
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadMessages() {
      try {
        const loadedMessages = await fetchMessages(conversationId);
        if (isMounted) {
          setMessages(loadedMessages);
          setError("");
        }
      } catch (loadError) {
        if (isMounted) {
          setError(loadError.message || "Unable to load messages.");
        }
      }
    }

    loadMessages();
    const timer = setInterval(loadMessages, 3000);

    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, [conversationId]);

  async function sendMessage(event) {
    event.preventDefault();
    const text = message.trim();
    if (!text || !conversationId) return;

    setIsSending(true);
    setError("");
    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Unable to send message.");
      setMessages((currentMessages) =>
        currentMessages.some((item) => item.id === data.id) ? currentMessages : [...currentMessages, data]
      );
      setMessage("");
    } catch (sendError) {
      setError(sendError.message || "Unable to send message.");
    } finally {
      setIsSending(false);
    if (!text) return;

    try {
      const response = await apiFetch(
        `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Unable to send your message.");
      }

      setMessages((previousMessages) =>
        previousMessages.some((item) => item.id === data.id)
          ? previousMessages
          : [...previousMessages, data]
      );
      setMessage("");
      setError("");
    } catch (sendError) {
      setError(sendError.message || "Unable to send your message.");
    }
  }

  return (
    <section aria-label="Conversation">
      <button type="button" onClick={onBack}>Back to People</button>
      <h2>Chat with {otherUser.displayName || otherUser.username}</h2>
      {error && <p role="alert">{error}</p>}
      <div style={{ height: "300px", overflowY: "auto" }} aria-live="polite">
        {messages.map((item) => (
          <p key={item.id} style={{ textAlign: item.senderId === userId ? "right" : "left" }}>
    <section className="messages-content" aria-labelledby="messages-title">
      <button className="messages-back" type="button" onClick={onBack}>
        Back to Inbox
      </button>
      <h1 id="messages-title">Chat with {otherUser.username}</h1>

      <div className="messages-list" aria-live="polite">
        {messages.map((item) => (
          <p
            key={item.id}
            className={`message-bubble ${item.senderId === currentUserId ? "is-mine" : ""}`}
          >
            {item.text}
          </p>
        ))}
      </div>
      <form onSubmit={sendMessage}>
        <label htmlFor="message-text">Message</label>
        <input
          id="message-text"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Type a message..."
          maxLength={4000}
          required
        />
        <button type="submit" disabled={!conversationId || isSending}>
          {isSending ? "Sending..." : "Send"}
        </button>

      {error && <p role="alert">{error}</p>}

      <form onSubmit={sendMessage}>
        <input
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Type a message..."
        />
        <button type="submit">Send</button>
      </form>
    </section>
  );
}
