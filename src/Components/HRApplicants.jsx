
import React from "react";

function HRApplicants() {

  const applicants = [
    { id: 1, name: "Student One", program: "BSIT", status: "Pending" },
    { id: 2, name: "Student Two", program: "BSIT", status: "Approved" },
    { id: 3, name: "Student Three", program: "BSCS", status: "Pending" }
  ];

  return (
    <div>
      <h2>Student Applicants</h2>

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Program</th>
            <th>Status</th>
          </tr>
        </thead>

        <tbody>
          {applicants.map((student) => (
            <tr key={student.id}>
              <td>{student.name}</td>
              <td>{student.program}</td>
              <td>{student.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default HRApplicants;
