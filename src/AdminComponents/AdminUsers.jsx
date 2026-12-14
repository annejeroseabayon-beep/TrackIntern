import React, { useCallback, useEffect, useState } from "react";
import { jsonOptions, requestJson } from "./adminApi";

function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const data = await requestJson("/api/admin/users?limit=100");
      setUsers(data.users);
    } catch (loadError) {
      setError(loadError.message || "Unable to load intern accounts.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function updateUser(user, isActive) {
    setError("");
    setNotice("");
    try {
      await requestJson(
        `/api/admin/users/${user.uid}`,
        jsonOptions("PATCH", { isActive })
      );
      setNotice(isActive ? "Account reactivated." : "Account deactivated.");
      await loadUsers();
    } catch (userError) {
      setError(userError.message || "Unable to update the account.");
    }
  }

  async function deleteUser(user) {
    if (!window.confirm(`Permanently delete intern account "${user.username}"?`)) return;
    setError("");
    setNotice("");
    try {
      await requestJson(`/api/admin/users/${user.uid}`, { method: "DELETE" });
      setNotice("Intern account deleted.");
      await loadUsers();
    } catch (userError) {
      setError(userError.message || "Unable to delete the account.");
    }
  }

  return (
    <section className="admin-section" aria-labelledby="admin-users-title">
      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      {notice && <p className="admin-alert admin-alert--success" role="status">{notice}</p>}
      {isLoading ? <p className="admin-loading" role="status">Loading intern accounts...</p> : (
        <>
          <div className="admin-section-heading">
            <div><p className="admin-eyebrow">ACCOUNT CONTROLS</p><h2 id="admin-users-title">Intern accounts</h2></div>
          </div>
          <div className="admin-record-list">
            {users.map((user) => {
              const hasActivity = user.applicationCount + user.attendanceCount + user.conversationCount > 0;
              return (
                <article className="admin-record" key={user.uid}>
                  <div className="admin-record__main">
                    <span className={`admin-status ${user.isActive ? "admin-status--active" : "admin-status--archived"}`}>{user.isActive ? "active" : "deactivated"}</span>
                    <h3>{user.displayName || user.username}</h3>
                    <p>@{user.username} · {user.applicationCount} applications · {user.attendanceCount} attendance records · {user.conversationCount} conversations</p>
                  </div>
                  <div className="admin-actions">
                    <button type="button" className="admin-button admin-button--secondary" onClick={() => updateUser(user, !user.isActive)}>
                      {user.isActive ? "Deactivate" : "Reactivate"}
                    </button>
                    {!hasActivity && <button type="button" className="admin-button admin-button--danger" onClick={() => deleteUser(user)}>Delete</button>}
                  </div>
                </article>
              );
            })}
            {!users.length && <p className="admin-empty">No intern accounts found.</p>}
          </div>
        </>
      )}
    </section>
  );
}

export default AdminUsers;
