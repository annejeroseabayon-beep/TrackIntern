import React, { useState } from "react";
import { Link } from "react-router-dom";
import "./HRAuth.css";

function HRSignup() {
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
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const responseText = await response.text();
      let data;
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        throw new Error(response.ok ? "The server returned an invalid response." : "Unable to create your HR account.");
      }

      if (!response.ok) {
        throw new Error(data?.error || "Unable to create your HR account.");
      }

      setSuccess(`Account @${data.username} created. Ask an admin to enable HR access.`);
      setUsername("");
      setPassword("");
    } catch (signupError) {
      setError(
        signupError instanceof TypeError
          ? 'The registration service is unavailable. Start the backend with "npm run start:backend" and try again.'
          : signupError.message || "Unable to create your HR account."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="hr-auth-page">
      <header className="hr-auth-header">
        <Link className="hr-auth-brand" to="/" aria-label="HR portal sign in">
          <span className="hr-auth-brand-mark" aria-hidden="true">TI</span>
          <span>TrackIntern <small>FOR EMPLOYERS</small></span>
        </Link>
        <p><Link to="/">HR sign in</Link></p>
      </header>

      <div className="hr-auth-layout">
        <section className="hr-auth-card" aria-labelledby="hr-signup-title">
          <div className="hr-auth-card-heading">
            <span className="hr-auth-card-icon" aria-hidden="true">+</span>
            <div>
              <p className="hr-auth-card-kicker">HR PORTAL</p>
              <h2 id="hr-signup-title">Create account</h2>
            </div>
          </div>

          <form onSubmit={handleSignup} autoComplete="on">
            <label htmlFor="hr-signup-username">Username</label>
            <input
              id="hr-signup-username"
              type="text"
              autoComplete="username"
              placeholder="Choose a username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              minLength={3}
              maxLength={30}
              pattern="[A-Za-z0-9][A-Za-z0-9._-]{1,28}[A-Za-z0-9]"
              aria-describedby="hr-signup-username-hint"
              required
            />
            <p className="hr-auth-field-hint" id="hr-signup-username-hint">
              3–30 characters: letters, numbers, . _ -
            </p>

            <label htmlFor="hr-signup-password">Password</label>
            <input
              id="hr-signup-password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />

            {error && <p className="hr-auth-error" role="alert">{error}</p>}
            {success && <p className="hr-auth-success" role="status">{success}</p>}

            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating account..." : "Create HR account"}
              <span aria-hidden="true">→</span>
            </button>
          </form>

          <p className="hr-auth-access-note">HR access requires admin approval.</p>
        </section>
      </div>
    </main>
  );
}

export default HRSignup;
