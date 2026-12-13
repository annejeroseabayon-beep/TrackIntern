import React, { useEffect, useState } from "react";
import SiteHeader from "./SiteHeader";
import "./Attendance.css";

const formatDate = (year, month, day) =>
  `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

function Attendance() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState("");
  const [proof, setProof] = useState(null);
  const [attendance, setAttendance] = useState({});
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  useEffect(() => {
    let isMounted = true;

    async function loadAttendance() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/attendance?month=${monthKey}`, {
          credentials: "same-origin",
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error || "Unable to load attendance.");
        }
        const records = Array.isArray(data?.attendance) ? data.attendance : [];
        if (isMounted) {
          setAttendance(Object.fromEntries(records.map((record) => [record.date, record])));
        }
      } catch (loadError) {
        if (isMounted) setError(loadError.message || "Unable to load attendance.");
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadAttendance();
    return () => {
      isMounted = false;
    };
  }, [monthKey]);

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
    setSelectedDate(formatDate(year, month, day));
    setProof(null);
    setError("");
  };

  const handleImageUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      setProof(null);
      return;
    }

    setError("");
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") setProof(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const submitAttendance = async (event) => {
    event.preventDefault();
    if (!selectedDate || !proof) {
      setError("Please select a date and upload your proof.");
      return;
    }
    if (attendance[selectedDate]) {
      setError("Attendance has already been submitted for this date.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/attendance", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate, status: "present" }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Unable to submit attendance.");
      }
      setAttendance((previous) => ({ ...previous, [data.date]: data }));
      setProof(null);
    } catch (submitError) {
      setError(submitError.message || "Unable to submit attendance.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const monthName = currentDate.toLocaleString("default", { month: "long" });

  return (
    <main className="jobs-page">
      <SiteHeader active="attendance" />
      <div className="attendance-container">
        <h2>My Attendance</h2>
        {error && <p role="alert">{error}</p>}
        {loading && <p role="status">Loading attendance...</p>}

        <div className="calendar">
          <div className="calendar-header">
            <button type="button" onClick={previousMonth} aria-label="Previous month">❮</button>
            <h3>{monthName} {year}</h3>
            <button type="button" onClick={nextMonth} aria-label="Next month">❯</button>
          </div>

          <div className="calendar-grid">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div className="calendar-day-name" key={day}>{day}</div>
            ))}
            {Array.from({ length: firstDay }).map((_, index) => (
              <div key={`empty-${index}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, index) => {
              const day = index + 1;
              const date = formatDate(year, month, day);
              return (
                <div
                  key={day}
                  className={`calendar-date ${selectedDate === date ? "selected" : ""} ${attendance[date] ? "present" : ""}`}
                  onClick={() => selectDay(day)}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selectedDate === date}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") selectDay(day);
                  }}
                >
                  {day}
                  {attendance[date] && <span className="attendance-check">✓</span>}
                </div>
              );
            })}
          </div>
        </div>

        <form className="attendance-upload" onSubmit={submitAttendance}>
          <h3>Submit Attendance</h3>
          <p>Selected Date: {selectedDate || "No date selected"}</p>
          <label htmlFor="proof-upload">Upload Login Proof</label>
          <input type="file" id="proof-upload" accept="image/*" onChange={handleImageUpload} />
          {proof && (
            <div className="proof-preview">
              <img src={proof} alt="Attendance proof preview" />
            </div>
          )}
          <button type="submit" disabled={isSubmitting || loading}>
            {isSubmitting ? "Submitting..." : "Submit Attendance"}
          </button>
        </form>

        <div className="attendance-legend">
          <span className="legend-present">✓</span>
          Attendance Submitted
        </div>
      </div>
    </main>
  );
}

export default Attendance;
