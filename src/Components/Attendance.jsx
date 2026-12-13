import React, { useState, useEffect } from "react";
import StudentLayout from "./StudentLayout";
import "./Attendance.css";
import "../Pages/Home.css";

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
    <StudentLayout>
      <section className="attendance-content" aria-labelledby="attendance-title">
        <p className="jobs-eyebrow">TRACK YOUR PROGRESS</p>
        <h1 id="attendance-title">My Attendance</h1>

        <div className="attendance-dashboard">
          <div className="calendar attendance-card">
            <div className="calendar-header">
              <button type="button" aria-label="Previous month" onClick={previousMonth}>❮</button>
              <h2>{monthName} {year}</h2>
              <button type="button" aria-label="Next month" onClick={nextMonth}>❯</button>
            </div>

            <div className="calendar-grid">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div className="calendar-day-name" key={day}>{day}</div>
              ))}

              {Array.from({ length: firstDay }).map((_, index) => (
                <div className="calendar-date calendar-date--empty" key={`empty-${index}`} />
              ))}

              {Array.from({ length: daysInMonth }, (_, index) => {
                const day = index + 1;
                const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

                return (
                  <button
                    type="button"
                    key={day}
                    className={`calendar-date ${
                      selectedDate === date ? "selected" : ""
                    } ${attendance[date] ? "present" : ""}`}
                    aria-pressed={selectedDate === date}
                    onClick={() => selectDay(day)}
                  >
                    {day}
                    {attendance[date] && <span className="attendance-check" aria-label="Attendance submitted">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="attendance-upload attendance-card">
            <h2>Submit Attendance</h2>
            <p className="attendance-selected-date">
              Selected date: <strong>{selectedDate || "No date selected"}</strong>
            </p>
            <label htmlFor="proof-upload">Upload login proof</label>
            <input
              type="file"
              id="proof-upload"
              accept="image/*"
              onChange={handleImageUpload}
            />

            {proof && (
              <div className="proof-preview">
                <img src={proof} alt="Attendance proof preview" />
              </div>
            )}

            <button type="button" onClick={submitAttendance}>
              Submit Attendance
            </button>
          </div>
        </div>

        <div className="attendance-legend">
          <span className="legend-present" aria-hidden="true">✓</span>
          Attendance submitted
        </div>
      </section>
    </StudentLayout>
  );
}

export default Attendance;
