import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import StudentLayout from "../UserComponents/StudentLayout";
import { apiFetch } from "../api";
import "./Home.css";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export default function Inbox() {
  const navigate = useNavigate();
  const [user] = useState(getStoredUser);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadConversations() {
      if (!user?.uid) {
        setError("Log in to view your inbox.");
        setLoading(false);
        return;
      }

      try {
        const response = await apiFetch("/api/conversations");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data?.error || "Unable to load your inbox.");
        }
        if (!Array.isArray(data.conversations)) {
          throw new Error("The server returned an invalid conversation list.");
        }

        if (isMounted) {
          setConversations(data.conversations);
          setError("");
        }
      } catch (loadError) {
        if (isMounted) {
          setError(loadError.message || "Unable to load your inbox.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadConversations();
    return () => {
      isMounted = false;
    };
  }, [user]);

  return (
    <StudentLayout>
      <section className="inbox-content" aria-labelledby="inbox-title">
        <p className="jobs-eyebrow">MESSAGING</p>
        <h1 id="inbox-title">Inbox</h1>
        {loading && <p role="status">Loading inbox...</p>}
        {!loading && error && <p role="alert">{error}</p>}
        {!loading && !error && conversations.length === 0 && (
          <p>Your inbox is empty.</p>
        )}
        {!loading &&
          !error &&
          conversations.map((conversation) => {
            const otherUserId = conversation.participants?.find(
              (participantId) => participantId !== user.uid
            );
            const username = otherUserId || "Unknown user";

            return (
              <button
                key={conversation.id}
                type="button"
                className="inbox-conversation"
                onClick={() => navigate(
                  `/messages/${encodeURIComponent(conversation.id)}`,
                  { state: { otherUser: { userId: otherUserId, username } } }
                )}
              >
                <strong>{username}</strong>
                <span>{conversation.lastMessageText || "No messages yet."}</span>
              </button>
            );
          })}
      </section>
    </StudentLayout>
  );
}
