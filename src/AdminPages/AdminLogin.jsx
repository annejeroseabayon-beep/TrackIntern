import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./AdminAuth.css";

function AdminLogin({ onAuthenticated }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const responseText = await response.text();
      let data;
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        throw new Error(response.ok ? "The server returned an invalid response." : "Unable to sign in to the admin portal.");
      }

      if (!response.ok) {
        throw new Error(data?.error || "Unable to sign in to the admin portal.");
      }

      localStorage.setItem("user", JSON.stringify(data));
      onAuthenticated(data);
      navigate("/", { replace: true });
    } catch (loginError) {
      setError(
        loginError instanceof TypeError
          ? 'The login service is unavailable. Start the backend with "npm run start:backend" and try again.'
          : loginError.message || "Unable to sign in to the admin portal."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="admin-auth-page">
      <div className="admin-auth-layout">
        <section className="admin-auth-card" aria-labelledby="admin-login-title">
          <div className="admin-auth-card-heading">
            <span className="admin-auth-card-icon" aria-hidden="true">A</span>
            <div>
              <p className="admin-auth-card-kicker">ADMIN PORTAL</p>
              <h2 id="admin-login-title">Sign in</h2>
            </div>
          </div>

          <form onSubmit={handleLogin} autoComplete="on">
            <label htmlFor="admin-login-username">Username</label>
            <input
              id="admin-login-username"
              type="text"
              autoComplete="username"
              placeholder="Your admin username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />

            <label htmlFor="admin-login-password">Password</label>
            <input
              id="admin-login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            {error && <p className="admin-auth-error" role="alert">{error}</p>}

            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Signing in..." : "Sign in"}
              <span aria-hidden="true">→</span>
            </button>
            <Link className="admin-auth-secondary-button" to="/signup">Create account</Link>
          </form>

          <p className="admin-auth-access-note">Administrator accounts only.</p>
        </section>
      </div>
    </main>
  );
}

export default AdminLogin;
