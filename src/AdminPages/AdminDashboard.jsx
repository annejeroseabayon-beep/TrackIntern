import React, { useState } from "react";
import AdminCompanies from "../AdminComponents/AdminCompanies";
import AdminJobs from "../AdminComponents/AdminJobs";
import AdminUsers from "../AdminComponents/AdminUsers";

const sections = [
  { id: "jobs", label: "Jobs", Component: AdminJobs },
  { id: "companies", label: "Companies", Component: AdminCompanies },
  { id: "users", label: "Intern accounts", Component: AdminUsers },
];

function AdminDashboard({ onLogout }) {
  const [activeTab, setActiveTab] = useState("jobs");
  const ActiveSection = sections.find((section) => section.id === activeTab).Component;

  return (
    <main className="admin-dashboard">
      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">TRACKINTERN ADMIN</p>
          <h1>Management portal</h1>
        </div>
        <button type="button" className="admin-button admin-button--secondary" onClick={onLogout}>Sign out</button>
      </header>

      <nav className="admin-tabs" aria-label="Admin sections">
        {sections.map(({ id, label }) => (
          <button
            type="button"
            key={id}
            className={activeTab === id ? "admin-tab is-active" : "admin-tab"}
            aria-current={activeTab === id ? "page" : undefined}
            onClick={() => setActiveTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      <ActiveSection />
    </main>
  );
}

export default AdminDashboard;
