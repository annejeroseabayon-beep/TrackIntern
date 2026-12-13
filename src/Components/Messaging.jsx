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
