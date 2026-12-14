import React, { useState } from "react";
import { Link } from "react-router-dom";
import "./AdminAuth.css";

function AdminSignup() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSignup = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/admin-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const responseText = await response.text();
      let data;
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        throw new Error(response.ok ? "The server returned an invalid response." : "Unable to create your admin account.");
      }

      if (!response.ok) {
        throw new Error(data?.error || "Unable to create your admin account.");
      }

      setSuccess(`Administrator account @${data.username} created. You can now sign in.`);
      setUsername("");
      setPassword("");
    } catch (signupError) {
      setError(
        signupError instanceof TypeError
          ? 'The registration service is unavailable. Start the backend with "npm run start:backend" and try again.'
          : signupError.message || "Unable to create your admin account."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="admin-auth-page">
      <div className="admin-auth-layout">
        <section className="admin-auth-card" aria-labelledby="admin-signup-title">
          <div className="admin-auth-card-heading">
            <span className="admin-auth-card-icon" aria-hidden="true">+</span>
            <div>
              <p className="admin-auth-card-kicker">ADMIN PORTAL</p>
              <h2 id="admin-signup-title">Create account</h2>
            </div>
          </div>

          <form onSubmit={handleSignup} autoComplete="on">
            <label htmlFor="admin-signup-username">Username</label>
            <input
              id="admin-signup-username"
              type="text"
              autoComplete="username"
              placeholder="Choose an admin username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              minLength={3}
              maxLength={30}
              pattern="[A-Za-z0-9][A-Za-z0-9._-]{1,28}[A-Za-z0-9]"
              aria-describedby="admin-signup-username-hint"
              required
            />
            <p className="admin-auth-field-hint" id="admin-signup-username-hint">
              3–30 characters: letters, numbers, . _ -
            </p>

            <label htmlFor="admin-signup-password">Password</label>
            <input
              id="admin-signup-password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />

            {error && <p className="admin-auth-error" role="alert">{error}</p>}
            {success && <p className="admin-auth-success" role="status">{success}</p>}

            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating account..." : "Create admin account"}
              <span aria-hidden="true">→</span>
            </button>
            <Link className="admin-auth-secondary-button" to="/">Admin sign in</Link>
          </form>

          <p className="admin-auth-access-note">Creates the first administrator account for this portal.</p>
        </section>
      </div>
    </main>
  );
}

export default AdminSignup;
