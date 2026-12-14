import React from "react";

function AdminDashboard({ onLogout }) {
  return (
    <main className="admin-portal-state">
      <p>Admin portal</p>
      <h1>Welcome to the administrator portal</h1>
      <p>Dashboard tools will be available here in the next setup phase.</p>
      <button type="button" onClick={onLogout}>Sign out</button>
    </main>
  );
}

export default AdminDashboard;
