import React, { useEffect, useState } from "react";
import { apiFetch } from "../api";

const APPLICATION_STATUSES = ["Applied", "Under review", "Accepted", "Rejected"];
const PAGE_SIZE = 25;

function HRApplicants() {
  const [applications, setApplications] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function loadApplications() {
      setLoading(true);
      setError("");
      try {
        const query = new URLSearchParams({
          limit: String(PAGE_SIZE),
          offset: String(page * PAGE_SIZE),
        });
        if (statusFilter) query.set("status", statusFilter);
        const response = await apiFetch(`/api/applications?${query}`);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error || "Unable to load applications.");
        }
        if (!Array.isArray(data.applications) || !Number.isInteger(data.total)) {
          throw new Error("The server returned an invalid application list.");
        }
        if (isMounted) {
          setApplications(data.applications);
          setTotal(data.total);
        }
      } catch (loadError) {
        if (isMounted) setError(loadError.message || "Unable to load applications.");
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadApplications();
    return () => {
      isMounted = false;
    };
  }, [page, retry, statusFilter]);

  async function updateStatus(application, status) {
    setSavingId(application.id);
    setError("");
    try {
      const response = await apiFetch(`/api/applications/${encodeURIComponent(application.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Unable to update application status.");
      }
      if (data.id !== application.id || data.status !== status) {
        throw new Error("The server returned an invalid application update.");
      }
      if (statusFilter && statusFilter !== status) {
        setPage(0);
        setRetry((previous) => previous + 1);
      } else {
        setApplications((previousApplications) => previousApplications.map((item) => (
          item.id === data.id ? data : item
        )));
      }
    } catch (updateError) {
      setError(updateError.message || "Unable to update application status.");
    } finally {
      setSavingId("");
    }
  }

  return (
    <section aria-labelledby="hr-applications-title">
      <h2 id="hr-applications-title">Internship applications</h2>
      <label className="hr-filter">
        <span>Filter by status</span>
        <select
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPage(0);
          }}
        >
          <option value="">All statuses</option>
          {APPLICATION_STATUSES.map((status) => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>
      </label>

      {loading ? (
        <p role="status">Loading applications...</p>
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
                  <th scope="col">Intern</th>
                  <th scope="col">Internship</th>
                  <th scope="col">Organization</th>
                  <th scope="col">Resume</th>
                  <th scope="col">Applied</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {applications.length === 0 ? (
                  <tr><td colSpan="6">No applications found.</td></tr>
                ) : applications.map((application) => (
                  <tr key={application.id}>
                    <td>{application.displayName || application.username}</td>
                    <td>{application.internshipTitle}</td>
                    <td>{application.organization}</td>
                    <td>
                      {application.hasResume ? (
                        <a href={`/api/applications/${encodeURIComponent(application.id)}/resume`}>
                          Download resume
                        </a>
                      ) : "Not provided"}
                    </td>
                    <td>{new Date(application.appliedAt).toLocaleDateString()}</td>
                    <td>
                      <label className="hr-status-control">
                        <span className="hr-visually-hidden">
                          Status for {application.displayName || application.username}
                        </span>
                        <select
                          value={application.status}
                          onChange={(event) => updateStatus(application, event.target.value)}
                          disabled={savingId === application.id}
                        >
                          {APPLICATION_STATUSES.map((status) => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </select>
                        {savingId === application.id && <span role="status">Saving...</span>}
                      </label>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="hr-pagination">
            <span>
              {total === 0
                ? "No applications"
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

export default HRApplicants;
