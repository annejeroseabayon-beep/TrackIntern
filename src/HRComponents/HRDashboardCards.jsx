import React, { useEffect, useState } from "react";
import { apiFetch } from "../api";

const statusCards = [
  { status: "Under review", label: "Under review" },
  { status: "Accepted", label: "Accepted" },
  { status: "Rejected", label: "Rejected" },
];

function HRDashboardCards() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function loadStats() {
      try {
        const response = await apiFetch("/api/applications?limit=1");
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error || "Unable to load application totals.");
        }
        if (
          !Number.isInteger(data.total) ||
          !data.counts ||
          !["Applied", "Under review", "Accepted", "Rejected"].every(
            (status) => Number.isInteger(data.counts[status])
          )
        ) {
          throw new Error("The server returned invalid application totals.");
        }
        if (isMounted) {
          setStats(data);
          setError("");
        }
      } catch (loadError) {
        if (isMounted) setError(loadError.message || "Unable to load application totals.");
      }
    }

    loadStats();
    return () => {
      isMounted = false;
    };
  }, [retry]);

  if (error) {
    return (
      <div>
        <p role="alert">{error}</p>
        <button type="button" onClick={() => setRetry((previous) => previous + 1)}>
          Retry
        </button>
      </div>
    );
  }

  if (!stats) {
    return <p role="status">Loading application totals...</p>;
  }

  return (
    <div className="hr-cards" aria-label="Application totals">
      <div className="hr-card">
        <h3>Total applications</h3>
        <p>{stats.total}</p>
      </div>
      <div className="hr-card">
        <h3>Applied</h3>
        <p>{stats.counts.Applied}</p>
      </div>
      {statusCards.map(({ status, label }) => (
        <div className="hr-card" key={status}>
          <h3>{label}</h3>
          <p>{stats.counts[status]}</p>
        </div>
      ))}
    </div>
  );
}

export default HRDashboardCards;
