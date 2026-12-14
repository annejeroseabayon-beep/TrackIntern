import React, { useEffect, useState } from "react";
import { apiFetch } from "../api";

const PAGE_SIZE = 25;

function HRAttendance() {
  const [attendance, setAttendance] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function loadAttendance() {
      setLoading(true);
      setError("");
      try {
        const query = new URLSearchParams({
          limit: String(PAGE_SIZE),
          offset: String(page * PAGE_SIZE),
        });
        const response = await apiFetch(`/api/attendance?${query}`);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error || "Unable to load attendance.");
        }
        if (!Array.isArray(data.attendance) || !Number.isInteger(data.total)) {
          throw new Error("The server returned an invalid attendance list.");
        }
        if (isMounted) {
          setAttendance(data.attendance);
          setTotal(data.total);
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
  }, [page, retry]);

  return (
    <section aria-labelledby="hr-attendance-title">
      <h2 id="hr-attendance-title">Attendance Monitoring</h2>
      {loading ? (
        <p role="status">Loading attendance...</p>
      ) : error ? (
        <div>
          <p role="alert">{error}</p>
          <button type="button" onClick={() => setRetry((previous) => previous + 1)}>
            Retry
          </button>
        </div>
      ) : (
        <>
          <div className="hr-table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col">Date</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {attendance.length === 0 ? (
                  <tr><td colSpan="3">No attendance records found.</td></tr>
                ) : attendance.map((record) => (
                  <tr key={record.id}>
                    <td>{record.displayName || record.username || record.userId}</td>
                    <td>{record.date}</td>
                    <td>{record.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="hr-pagination">
            <span>
              {total === 0
                ? "No attendance records"
                : `Showing ${page * PAGE_SIZE + 1}-${Math.min((page + 1) * PAGE_SIZE, total)} of ${total}`}
            </span>
            <div>
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(0, current - 1))}
                disabled={page === 0}
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setPage((current) => current + 1)}
                disabled={(page + 1) * PAGE_SIZE >= total}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export default HRAttendance;
