import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./HRLogin.css";

function HRLogin({ onAuthenticated }) {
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
      const response = await fetch("/api/auth/hr-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const responseText = await response.text();
      let data;
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        throw new Error(response.ok ? "The server returned an invalid response." : "Unable to sign in to the HR portal.");
      }

      if (!response.ok) {
        throw new Error(data?.error || "Unable to sign in to the HR portal.");
      }

      localStorage.setItem("user", JSON.stringify(data));
      onAuthenticated(data);
      navigate("/", { replace: true });
    } catch (loginError) {
      setError(
        loginError instanceof TypeError
          ? 'The login service is unavailable. Start the backend with "npm run start:backend" and try again.'
          : loginError.message || "Unable to sign in to the HR portal."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="hr-login-page">
      <div className="hr-login-card" role="region" aria-labelledby="hr-login-title">
          <h1 id="hr-login-title">HR Login</h1>

          <form onSubmit={handleLogin} autoComplete="on">
            <label htmlFor="hr-login-username">Username</label>
            <input
              id="hr-login-username"
              type="text"
              autoComplete="username"
              placeholder="Username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />

            <label htmlFor="hr-login-password">Password</label>
            <input
              id="hr-login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            {error && <p className="hr-login-error" role="alert">{error}</p>}

            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Signing in..." : "Sign in"}
              <span aria-hidden="true">→</span>
            </button>
            <Link className="hr-login-secondary" to="/hr/signup">Create account</Link>
          </form>
      </div>
    </main>
  );
}

export default HRLogin;
