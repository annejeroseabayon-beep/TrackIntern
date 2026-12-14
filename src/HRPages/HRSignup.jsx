import React, { useState } from "react";
import { Link } from "react-router-dom";
import "./HRSignup.css";

function HRSignup() {
  const [inviteCode, setInviteCode] = useState("");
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
      const response = await fetch("/api/auth/hr-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode: inviteCode.trim(), username: username.trim(), password }),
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

      setSuccess(`HR account @${data.username} for ${data.organization} created. You can now sign in.`);
      setInviteCode("");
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
    <main className="hr-signup-page">
      <div className="hr-signup-card" role="region" aria-labelledby="hr-signup-title">
          <h1 id="hr-signup-title">HR Signup</h1>

          <form onSubmit={handleSignup} autoComplete="on">
            <label htmlFor="hr-signup-invite">Company invitation code</label>
            <input
              id="hr-signup-invite"
              type="text"
              autoComplete="off"
              placeholder="Invitation code"
              value={inviteCode}
              onChange={(event) => setInviteCode(event.target.value)}
              required
            />

            <label htmlFor="hr-signup-username">Username</label>
            <input
              id="hr-signup-username"
              type="text"
              autoComplete="username"
              placeholder="Username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              minLength={3}
              maxLength={30}
              pattern="[A-Za-z0-9][A-Za-z0-9._-]{1,28}[A-Za-z0-9]"
              aria-describedby="hr-signup-username-hint"
              required
            />
            <p className="hr-signup-hint" id="hr-signup-username-hint">3–30 characters</p>

            <label htmlFor="hr-signup-password">Password</label>
            <input
              id="hr-signup-password"
              type="password"
              autoComplete="new-password"
              placeholder="Password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />

            {error && <p className="hr-signup-error" role="alert">{error}</p>}
            {success && <p className="hr-signup-success" role="status">{success}</p>}

            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating account..." : "Create HR account"}
              <span aria-hidden="true">→</span>
            </button>
            <Link className="hr-signup-secondary" to="/hr/login">HR sign in</Link>
          </form>
          <p className="hr-signup-note">HR access is limited to the company assigned to your invitation.</p>
      </div>
    </main>
  );
}

export default HRSignup;
