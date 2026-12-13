
import React, { useEffect, useState } from "react";
import { apiFetch } from "../api";

function HRDashboardCards() {
  const [counts, setCounts] = useState({ applicants: null, trainees: null, attendance: null });

  useEffect(() => {
    let isMounted = true;

    const loadCounts = async () => {
      try {
        const [usersResponse, attendanceResponse] = await Promise.all([
          apiFetch("/api/users?limit=100"),
          apiFetch("/api/attendance?limit=100"),
        ]);
        const [usersData, attendanceData] = await Promise.all([
          usersResponse.json(),
          attendanceResponse.json(),
        ]);
        if (!usersResponse.ok || !attendanceResponse.ok) return;
        const students = (usersData.users || []).filter((user) => user.role === "user");
        if (isMounted) {
          setCounts({
            applicants: students.length,
            trainees: students.length,
            attendance: (attendanceData.attendance || []).length,
          });
        }
      } catch {
        if (isMounted) setCounts({ applicants: 0, trainees: 0, attendance: 0 });
      }
    };

    loadCounts();
    return () => { isMounted = false; };
  }, []);

  return (
    <div className="hr-cards">

      <div className="hr-card">
        <h3>Applicants</h3>
        <p>{counts.applicants === null ? "Loading..." : `${counts.applicants} registered students`}</p>
      </div>

      <div className="hr-card">
        <h3>Trainees</h3>
        <p>{counts.trainees === null ? "Loading..." : `${counts.trainees} student accounts`}</p>
      </div>

      <div className="hr-card">
        <h3>Attendance</h3>
        <p>{counts.attendance === null ? "Loading..." : `${counts.attendance} records`}</p>
      </div>

    </div>
  );
}

export default HRDashboardCards;
