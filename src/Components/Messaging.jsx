import { useEffect, useState } from "react";
import { apiFetch } from "../api";

async function readJson(response, fallbackMessage) {
  const responseText = await response.text();
  let data;

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    throw new Error(
      response.ok ? "The server returned an invalid response." : fallbackMessage
    );
  }

  if (!response.ok) {
    throw new Error(data?.error || fallbackMessage);
  }
  return data;
}

async function fetchMessages(conversationId) {
  const response = await apiFetch(
    `/api/conversations/${encodeURIComponent(conversationId)}/messages`
  );
  const data = await readJson(response, "Unable to load messages.");

  if (!Array.isArray(data.messages)) {
    throw new Error("The server returned an invalid message list.");
  }
  return data.messages;
}

export default function Messaging({
  conversationId,
  currentUserId,
  otherUser,
  onBack,
}) {
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setMessages([]);
    setIsLoading(true);
    setError("");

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
      } finally {
        if (isMounted) setIsLoading(false);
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
    if (!text || !conversationId || isSending) return;

    setIsSending(true);
    setError("");
    try {
      const response = await apiFetch(
        `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        }
      );
      const data = await readJson(response, "Unable to send your message.");
      if (typeof data.id !== "string" || typeof data.senderId !== "string") {
        throw new Error("The server returned an invalid message.");
      }

      setMessages((previousMessages) =>
        previousMessages.some((item) => item.id === data.id)
          ? previousMessages
          : [...previousMessages, data]
      );
      setMessage("");
    } catch (sendError) {
      setError(sendError.message || "Unable to send your message.");
    } finally {
      setIsSending(false);
    }
  }

  const recipientName = otherUser?.username || otherUser?.displayName || "your contact";

  return (
    <section className="messages-content" aria-labelledby="messages-title">
      <button className="messages-back" type="button" onClick={onBack}>
        Back to Inbox
      </button>
      <h1 id="messages-title">Chat with {recipientName}</h1>

      {error && <p role="alert">{error}</p>}

      <div className="messages-list" aria-live="polite">
        {isLoading && <p role="status">Loading messages...</p>}
        {!isLoading && messages.length === 0 && <p>No messages yet. Start the conversation.</p>}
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
        <label className="jobs-visually-hidden" htmlFor="message-text">Message</label>
        <input
          id="message-text"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Type a message..."
          maxLength={4000}
          autoComplete="off"
          required
        />
        <button type="submit" disabled={!message.trim() || isSending}>
          {isSending ? "Sending..." : "Send"}
        </button>
      </form>
    </section>
  );
}
