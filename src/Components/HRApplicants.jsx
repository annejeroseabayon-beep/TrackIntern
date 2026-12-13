
import React, { useEffect, useState } from "react";
import { apiFetch } from "../api";

function HRApplicants() {
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const loadApplicants = async () => {
      try {
        const response = await apiFetch("/api/users?limit=100");
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error || "Unable to load students.");
        if (isMounted) {
          setApplicants((data.users || []).filter((user) => user.role === "user"));
        }
      } catch (loadError) {
        if (isMounted) setError(loadError.message || "Unable to load students.");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadApplicants();
    return () => { isMounted = false; };
  }, []);

  if (loading) return <p role="status">Loading students...</p>;
  if (error) return <p role="alert">{error}</p>;

  return (
    <div>
      <h2>Student Applicants</h2>

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Username</th>
            <th>Status</th>
          </tr>
        </thead>

        <tbody>
          {applicants.length === 0 ? (
            <tr><td colSpan="3">No student accounts found.</td></tr>
          ) : applicants.map((student) => (
            <tr key={student.uid}>
              <td>{student.displayName || student.username}</td>
              <td>{student.username}</td>
              <td>Registered</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default HRApplicants;
