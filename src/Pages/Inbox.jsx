import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Messages from "../Components/Messaging";
import LogoutButton from "../Components/LogoutButton";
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
  const [user] = useState(getStoredUser);
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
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

  if (selectedConversation) {
    return (
      <Messages
        conversationId={selectedConversation.id}
        currentUserId={user.uid}
        otherUser={selectedConversation.otherUser}
        onBack={() => setSelectedConversation(null)}
      />
    );
  }

  return (
    <main className="jobs-page">
      <header className="jobs-header">
        <Link className="jobs-brand" to="/Home" aria-label="TrackIntern home">
          <span className="jobs-brand__mark" aria-hidden="true">T</span>
          <span>TrackIntern</span>
        </Link>
        <nav className="jobs-nav" aria-label="Main navigation">
          <Link to="/Home">Internships</Link>
          <Link to="/users">People</Link>
          <Link to="/attendance">Attendance</Link>
          <LogoutButton className="jobs-logout" />
        </nav>
      </header>

      <section className="people-content">
        <h2>Inbox</h2>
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
                onClick={() =>
                  setSelectedConversation({
                    id: conversation.id,
                    otherUser: { userId: otherUserId, username },
                  })
                }
                style={{
                  display: "block",
                  width: "100%",
                  border: "1px solid gray",
                  padding: "15px",
                  marginBottom: "10px",
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <strong>{username}</strong>
                <p>{conversation.lastMessageText || "No messages yet."}</p>
              </button>
            );
          })}
      </section>
    </main>
  );
}
