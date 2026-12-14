import React, { useEffect, useState } from "react";
import StudentLayout from "./StudentLayout";
import { apiFetch } from "../api";
import "./Attendance.css";

const formatDate = (year, month, day) =>
  `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

function localDateKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return formatDate(date.getFullYear(), date.getMonth(), date.getDate());
}

function Attendance() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState("");
  const [attendance, setAttendance] = useState({});
  const [accountCreatedDate, setAccountCreatedDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  const todayKey = formatDate(today.getFullYear(), today.getMonth(), today.getDate());

  useEffect(() => {
    let isMounted = true;

    async function loadAttendance() {
      setLoading(true);
      setError("");
      try {
        const [attendanceResponse, profileResponse] = await Promise.all([
          apiFetch(`/api/attendance?month=${monthKey}`),
          apiFetch("/api/auth/me"),
        ]);
        const [attendanceData, profile] = await Promise.all([
          attendanceResponse.json(),
          profileResponse.json(),
        ]);
        if (!attendanceResponse.ok) {
          throw new Error(attendanceData?.error || "Unable to load attendance.");
        }
        if (!profileResponse.ok) {
          throw new Error(profile?.error || "Unable to load your profile.");
        }
        if (!Array.isArray(attendanceData?.attendance)) {
          throw new Error("The server returned an invalid attendance list.");
        }
        if (typeof profile?.createdAt !== "string" || !localDateKey(profile.createdAt)) {
          throw new Error("The server returned an invalid account creation date.");
        }
        if (isMounted) {
          setAttendance(Object.fromEntries(attendanceData.attendance.map((record) => [record.date, record])));
          setAccountCreatedDate(localDateKey(profile.createdAt));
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
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
    setSelectedDate("");
  };

  const selectDay = (day) => {
    setSelectedDate(formatDate(year, month, day));
    setError("");
  };

  function statusForDate(date) {
    const record = attendance[date];
    if (record?.status === "present" || record?.status === "late") return "present";
    if (record?.status === "absent") return "absent";
    if (record?.status === "excused") return "excused";
    if (accountCreatedDate && date >= accountCreatedDate && date < todayKey) return "absent";
    return "";
  }

  const submitAttendance = async (event) => {
    event.preventDefault();
    if (!selectedDate) {
      setError("Please select a date.");
      return;
    }
    if (attendance[selectedDate]) {
      setError("Attendance has already been submitted for this date.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      const response = await apiFetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate, status: "present" }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Unable to submit attendance.");
      }
      setAttendance((previous) => ({ ...previous, [data.date]: data }));
    } catch (submitError) {
      setError(submitError.message || "Unable to submit attendance.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const monthName = currentDate.toLocaleString("default", { month: "long" });

  return (
    <StudentLayout>
      <section className="attendance-container" aria-labelledby="attendance-title">
        <h1 id="attendance-title">My Attendance</h1>
        {error && <p className="attendance-error" role="alert">{error}</p>}
        {loading && <p className="attendance-loading" role="status">Loading attendance...</p>}

        <div className="attendance-dashboard">
          <div className="calendar">
            <div className="calendar-header">
              <button type="button" onClick={previousMonth} aria-label="Previous month">❮</button>
              <h2>{monthName} {year}</h2>
              <button type="button" onClick={nextMonth} aria-label="Next month">❯</button>
            </div>

            <div className="calendar-grid">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div className="calendar-day-name" key={day}>{day}</div>
              ))}
              {Array.from({ length: firstDay }).map((_, index) => (
                <div key={`empty-${index}`} aria-hidden="true" />
              ))}
              {Array.from({ length: daysInMonth }, (_, index) => {
                const day = index + 1;
                const date = formatDate(year, month, day);
                const status = statusForDate(date);
                const label = status === "present" ? "Present" : status === "absent" ? "Absent" : status === "excused" ? "Excused" : "No attendance mark";
                return (
                  <button
                    type="button"
                    key={day}
                    className={`calendar-date ${selectedDate === date ? "selected" : ""} ${status ? `calendar-date--${status}` : ""}`}
                    onClick={() => selectDay(day)}
                    aria-label={`${date}, ${label}`}
                    aria-pressed={selectedDate === date}
                  >
                    {day}
                    {status && (
                      <span className={`attendance-mark attendance-mark--${status}`} aria-hidden="true">
                        {status === "present" ? "✓" : status === "absent" ? "×" : "E"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <form className="attendance-form" onSubmit={submitAttendance}>
            <h2>Mark Attendance</h2>
            <p className="attendance-selected-date">Selected date: <strong>{selectedDate || "No date selected"}</strong></p>
            <p className="attendance-instructions">Select a date and mark yourself present. No login proof is needed.</p>
            <button type="submit" disabled={isSubmitting || loading || !selectedDate || Boolean(attendance[selectedDate])}>
              {isSubmitting ? "Submitting..." : attendance[selectedDate] ? "Attendance recorded" : "Mark Present"}
            </button>
          </form>
        </div>

        <div className="attendance-legend" role="group" aria-label="Attendance calendar legend">
          <span className="attendance-legend-item"><span className="legend-mark legend-mark--present" aria-hidden="true">✓</span>Present</span>
          <span className="attendance-legend-item"><span className="legend-mark legend-mark--absent" aria-hidden="true">×</span>Absent</span>
          <span className="attendance-legend-item"><span className="legend-mark legend-mark--excused" aria-hidden="true">E</span>Excused</span>
        </div>
      </section>
    </StudentLayout>
  );
}

export default Attendance;
