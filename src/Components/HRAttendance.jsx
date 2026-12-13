
import React, { useEffect, useState } from "react";
import { apiFetch } from "../api";

function HRAttendance() {
  const [attendance, setAttendance] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const loadAttendance = async () => {
      try {
        const [attendanceResponse, usersResponse] = await Promise.all([
          apiFetch("/api/attendance?limit=100"),
          apiFetch("/api/users?limit=100"),
        ]);
        const [attendanceData, usersData] = await Promise.all([
          attendanceResponse.json(),
          usersResponse.json(),
        ]);
        if (!attendanceResponse.ok) throw new Error(attendanceData?.error || "Unable to load attendance.");
        if (!usersResponse.ok) throw new Error(usersData?.error || "Unable to load users.");
        if (isMounted) {
          setAttendance(attendanceData.attendance || []);
          setUsers(usersData.users || []);
        }
      } catch (loadError) {
        if (isMounted) setError(loadError.message || "Unable to load attendance.");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadAttendance();
    return () => { isMounted = false; };
  }, []);

  const userNames = new Map(users.map((user) => [
    user.uid,
    user.displayName || user.username,
  ]));

  if (loading) return <p role="status">Loading attendance...</p>;
  if (error) return <p role="alert">{error}</p>;

  return (
    <div>
      <h2>Attendance Monitoring</h2>

      <table>
        <thead>
          <tr>
            <th>Student</th>
            <th>Date</th>
            <th>Status</th>
          </tr>
        </thead>

        <tbody>
          {attendance.length === 0 ? (
            <tr><td colSpan="3">No attendance records found.</td></tr>
          ) : attendance.map((record) => (
            <tr key={record.id}>
              <td>{userNames.get(record.userId) || record.userId}</td>
              <td>{record.date}</td>
              <td>{record.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default HRAttendance;
