import React, { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import AdminLogin from "./AdminPages/AdminLogin";
import AdminSignup from "./AdminPages/AdminSignup";
import AdminDashboard from "./AdminPages/AdminDashboard";
import "./AdminPages/AdminPortal.css";
import { apiFetch } from "./api";

function AdminPortalGate() {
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
          throw new Error(response.ok ? "The server returned an invalid response." : "Unable to verify your admin session.");
        }

        if (response.status === 401) {
          if (isMounted) {
            setUser(null);
            setError("");
          }
          return;
        }
        if (!response.ok) {
          throw new Error(data?.error || "Unable to verify your admin session.");
        }
        if (isMounted) {
          setUser(data.role === "admin" ? data : null);
          setError("");
        }
      } catch (sessionError) {
        if (isMounted) setError(sessionError.message || "Unable to verify your admin session.");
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
    return <main className="admin-portal-state" role="status">Verifying admin access...</main>;
  }
  if (error) {
    return (
      <main className="admin-portal-state">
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
        <Route path="/signup" element={<AdminSignup />} />
        <Route path="*" element={<AdminLogin onAuthenticated={setUser} />} />
      </Routes>
    );
  }
  return <AdminDashboard onLogout={handleLogout} />;
}

export default function AdminApp() {
  return (
    <BrowserRouter>
      <AdminPortalGate />
    </BrowserRouter>
  );
}
