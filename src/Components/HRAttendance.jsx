
import React from "react";

function HRAttendance() {

  const attendance = [
    { id: 1, name: "Student One", date: "December 12, 2026", status: "Present" },
    { id: 2, name: "Student Two", date: "December 12, 2026", status: "Pending" }
  ];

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
          {attendance.map((record) => (
            <tr key={record.id}>
              <td>{record.name}</td>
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
