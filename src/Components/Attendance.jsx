import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import LogoutButton from "./LogoutButton";
import "./Attendance.css";

function Attendance() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState("");
  const [proof, setProof] = useState(null);
  const [attendance, setAttendance] = useState(() => {
    return JSON.parse(localStorage.getItem("attendance")) || {};
  });

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

 
  useEffect(() => {
    localStorage.setItem("attendance", JSON.stringify(attendance));
  }, [attendance]);

 
  const previousMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
    setSelectedDate("");
    setProof(null);
  };


  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
    setSelectedDate("");
    setProof(null);
  };

  
  const selectDay = (day) => {
    const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    setSelectedDate(date);
    setProof(null);
  };

  
  const handleImageUpload = (e) => {
    const file = e.target.files[0];

    if (file && file.type.startsWith("image/")) {
      const reader = new FileReader();

      reader.onloadend = () => {
        setProof(reader.result);
      };

      reader.readAsDataURL(file);
    }
  };

 
  const submitAttendance = () => {
    if (!selectedDate || !proof) {
      alert("Please select a date and upload your proof.");
      return;
    }

    setAttendance((prev) => ({
      ...prev,
      [selectedDate]: proof
    }));

    alert("Attendance submitted successfully!");
    setProof(null);
  };

  const monthName = currentDate.toLocaleString("default", {
    month: "long"
  });

  return (
    <div className="attendance-container">
      <header className="attendance-header">
        <Link className="attendance-brand" to="/Home">TrackIntern</Link>
        <nav className="attendance-nav" aria-label="Main navigation">
          <Link to="/Home">Internships</Link>
          <Link to="/users">People</Link>
          <LogoutButton className="attendance-logout" />
        </nav>
      </header>

      <h2>My Attendance</h2>

      <div className="calendar">

        <div className="calendar-header">
          <button onClick={previousMonth}>❮</button>

          <h3>{monthName} {year}</h3>

          <button onClick={nextMonth}>❯</button>
        </div>

        <div className="calendar-grid">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
            (day) => (
              <div className="calendar-day-name" key={day}>
                {day}
              </div>
            )
          )}

          {Array.from({ length: firstDay }).map((_, index) => (
            <div key={`empty-${index}`}></div>
          ))}

          {Array.from({ length: daysInMonth }, (_, index) => {
            const day = index + 1;

            const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

            return (
              <div
                key={day}
                className={`calendar-date ${
                  selectedDate === date ? "selected" : ""
                } ${attendance[date] ? "present" : ""}`}
                onClick={() => selectDay(day)}
              >
                {day}

                {attendance[date] && (
                  <span className="attendance-check">✓</span>
                )}
              </div>
            );
          })}
        </div>

      </div>

      <div className="attendance-upload">

        <h3>Submit Attendance</h3>

        <p>
          Selected Date: {selectedDate || "No date selected"}
        </p>

        <label htmlFor="proof-upload">
          Upload Login Proof
        </label>

        <input
          type="file"
          id="proof-upload"
          accept="image/*"
          onChange={handleImageUpload}
        />

        {proof && (
          <div className="proof-preview">
            <img src={proof} alt="Attendance proof" />
          </div>
        )}

        <button onClick={submitAttendance}>
          Submit Attendance
        </button>

      </div>

      <div className="attendance-legend">
        <span className="legend-present">✓</span>
        Attendance Submitted
      </div>

    </div>
  );
}

export default Attendance;
