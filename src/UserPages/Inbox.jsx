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

const mockMessages = [
  {
    id: "mock-1",
    sender: "HR Department",
    senderEmail: "hr@trackintern.com",
    subject: "Interview Schedule Confirmation",
    preview: "Your interview for the Information Technology internship is scheduled for next week.",
    time: "10:24 AM",
    unread: true,
    starred: true,
  },
  {
    id: "mock-2",
    sender: "Mika Reyes",
    senderEmail: "mika.reyes@trackintern.com",
    subject: "Internship application checklist",
    preview: "Here are the documents and requirements we discussed for your application.",
    time: "9:15 AM",
    unread: true,
    starred: false,
  },
  {
    id: "mock-3",
    sender: "Career Services",
    senderEmail: "careers@trackintern.edu",
    subject: "Career fair registration",
    preview: "Registration is now open for the upcoming internship and career opportunities fair.",
    time: "Yesterday",
    unread: false,
    starred: true,
  },
  {
    id: "mock-4",
    sender: "Noah Cruz",
    senderEmail: "noah.cruz@trackintern.com",
    subject: "Project team meeting",
    preview: "Can we move our portfolio review meeting to Friday afternoon?",
    time: "Yesterday",
    unread: false,
    starred: false,
  },
  {
    id: "mock-5",
    sender: "TrackIntern Updates",
    senderEmail: "updates@trackintern.com",
    subject: "New internship listings available",
    preview: "Several new opportunities matching your selected course were added this week.",
    time: "Dec 12",
    unread: false,
    starred: false,
  },
];

export default function Inbox() {
  const navigate = useNavigate();
  const [user] = useState(getStoredUser);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [activeFolder, setActiveFolder] = useState("Primary");
  const [activeMessage, setActiveMessage] = useState(null);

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
        <h1 className="jobs-visually-hidden" id="inbox-title">Inbox</h1>

        <header className="gmail-toolbar">
          <button type="button" className="gmail-compose" onClick={() => setActiveFolder("Compose")}>
            <span aria-hidden="true">＋</span>
            Compose
          </button>
          <label className="gmail-search">
            <span aria-hidden="true">⌕</span>
            <span className="jobs-visually-hidden">Search mail</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search mail"
            />
          </label>
        </header>

        <div className="gmail-layout">
          <nav className="gmail-sidebar" aria-label="Mailbox">
            {["Primary", "Starred", "Sent", "Drafts", "More"].map((folder) => (
              <button
                key={folder}
                type="button"
                className={activeFolder === folder ? "is-active" : ""}
                onClick={() => setActiveFolder(folder)}
              >
                <span aria-hidden="true">
                  {folder === "Primary" ? "▰" : folder === "Starred" ? "☆" : folder === "Sent" ? "›" : folder === "Drafts" ? "□" : "···"}
                </span>
                {folder}
              </button>
            ))}
          </nav>

          <div className="gmail-mail">
            {activeFolder === "Compose" ? (
              <div className="gmail-compose-panel">
                <div className="gmail-compose-panel__header">
                  <strong>New message</strong>
                  <button type="button" onClick={() => setActiveFolder("Primary")} aria-label="Close compose">×</button>
                </div>
                <input aria-label="Recipient" placeholder="Recipients" />
                <input aria-label="Subject" placeholder="Subject" />
                <textarea aria-label="Message" placeholder="Write a message..." />
                <button type="button" className="gmail-send" onClick={() => setActiveFolder("Primary")}>Send</button>
              </div>
            ) : (
              <>
                <div className="gmail-mail-toolbar">
                  <label>
                    <input type="checkbox" aria-label="Select all messages" />
                  </label>
                  <button type="button" title="Refresh" onClick={() => setLoading(false)}>↻</button>
                  <span>{activeFolder}</span>
                </div>

                {loading && <p className="gmail-status" role="status">Loading inbox...</p>}

                {!loading && (
                  <div className="gmail-message-list">
                    {mockMessages
                      .filter((message) => activeFolder !== "Starred" || message.starred)
                      .filter((message) => {
                        const haystack = `${message.sender} ${message.senderEmail} ${message.subject} ${message.preview}`.toLowerCase();
                        return haystack.includes(search.toLowerCase());
                      })
                      .map((message) => (
                        <button
                          key={message.id}
                          type="button"
                          className={`gmail-message ${message.unread ? "is-unread" : ""} ${activeMessage?.id === message.id ? "is-active" : ""}`}
                          onClick={() => setActiveMessage(message)}
                        >
                          <span className="gmail-message__avatar" aria-hidden="true">{message.sender.charAt(0)}</span>
                          <span className="gmail-message__sender">{message.sender}</span>
                          <span className="gmail-message__copy">
                            <strong>{message.subject}</strong>
                            <span> — {message.preview}</span>
                          </span>
                          <span className={`gmail-message__star ${message.starred ? "is-starred" : ""}`} aria-label={message.starred ? "Starred" : "Not starred"}>
                            {message.starred ? "★" : "☆"}
                          </span>
                          <time>{message.time}</time>
                        </button>
                      ))}

                    {!error && conversations.map((conversation) => {
                      const otherUserId = conversation.participants?.find(
                        (participantId) => participantId !== user.uid
                      );
                      const username = otherUserId || "Unknown user";
                      return (
                        <button
                          key={conversation.id}
                          type="button"
                          className="gmail-message"
                          onClick={() => navigate(
                            `/messages/${encodeURIComponent(conversation.id)}`,
                            { state: { otherUser: { userId: otherUserId, username } } }
                          )}
                        >
                          <span className="gmail-message__avatar" aria-hidden="true">{username.charAt(0).toUpperCase()}</span>
                          <span className="gmail-message__sender">{username}</span>
                          <span className="gmail-message__copy">
                            <strong>Conversation</strong>
                            <span> — {conversation.lastMessageText || "No messages yet."}</span>
                          </span>
                          <time>Now</time>
                        </button>
                      );
                    })}
                  </div>
                )}

                {activeMessage && (
                  <aside className="gmail-reading-pane" aria-label={`Message from ${activeMessage.sender}`}>
                    <button type="button" className="gmail-reading-pane__close" onClick={() => setActiveMessage(null)} aria-label="Close message">×</button>
                    <p>{activeMessage.senderEmail}</p>
                    <h2>{activeMessage.subject}</h2>
                    <span>To: {user?.displayName || user?.username || "you"}</span>
                    <div>{activeMessage.preview}</div>
                    <button type="button" onClick={() => setActiveFolder("Compose")}>Reply</button>
                  </aside>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </StudentLayout>
  );
}
