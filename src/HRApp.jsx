import React, { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import HRLogin from "./HRPages/HRLogin";
import HRSignup from "./HRPages/HRSignup";
import HRWall from "./HRPages/HRWall";
import "./HRPages/HRWall.css";
import { apiFetch } from "./api";

function HRPortalGate() {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const handleLogout = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
    }
  };

  useEffect(() => {
    let isMounted = true;

    async function verifySession() {
      try {
        const response = await apiFetch("/api/auth/me");
        const responseText = await response.text();
        let data;
        try {
          data = responseText ? JSON.parse(responseText) : {};
        } catch {
          throw new Error(response.ok ? "The server returned an invalid response." : "Unable to verify your HR session.");
        }

        if (response.status === 401) {
          if (isMounted) {
            setUser(null);
            setError("");
          }
          return;
        }
        if (!response.ok) {
          throw new Error(data?.error || "Unable to verify your HR session.");
        }
        if (isMounted) {
          setUser(data.role === "hr" ? data : null);
          setError("");
        }
      } catch (sessionError) {
        if (isMounted) setError(sessionError.message || "Unable to verify your HR session.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    verifySession();
    return () => {
      isMounted = false;
    };
  }, [retry]);

  if (isLoading) {
    return <main className="hr-portal-state" role="status">Verifying HR access...</main>;
  }
  if (error) {
    return (
      <main className="hr-portal-state">
        <p role="alert">{error}</p>
        <button type="button" onClick={() => {
          setIsLoading(true);
          setRetry((previous) => previous + 1);
        }}>
          Retry
        </button>
      </main>
    );
  }
  if (!user) {
    return (
      <Routes>
        <Route path="/signup" element={<HRSignup />} />
        <Route path="/hr/signup" element={<HRSignup />} />
        <Route path="/hr/login" element={<HRLogin onAuthenticated={setUser} />} />
        <Route path="*" element={<HRLogin onAuthenticated={setUser} />} />
      </Routes>
    );
  }
  return <HRWall onLogout={handleLogout} />;
}

export default function HRApp() {
  return (
    <BrowserRouter>
      <HRPortalGate />
    </BrowserRouter>
  );
}
