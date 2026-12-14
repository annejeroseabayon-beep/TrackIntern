import React, { useCallback, useEffect, useState } from "react";
import { jsonOptions, requestJson } from "./adminApi";

function AdminCompanies() {
  const [companies, setCompanies] = useState([]);
  const [companyName, setCompanyName] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCompanies = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const data = await requestJson("/api/admin/companies?limit=100");
      setCompanies(data.companies);
    } catch (loadError) {
      setError(loadError.message || "Unable to load companies.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  async function addCompany(event) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      await requestJson("/api/admin/companies", jsonOptions("POST", { name: companyName }));
      setCompanyName("");
      setNotice("Company added.");
      await loadCompanies();
    } catch (companyError) {
      setError(companyError.message || "Unable to add the company.");
    } finally {
      setIsSaving(false);
    }
  }

  async function updateCompany(company) {
    setError("");
    setNotice("");
    try {
      await requestJson(
        `/api/admin/companies/${company.id}`,
        jsonOptions("PATCH", { status: company.status === "active" ? "archived" : "active" })
      );
      setNotice(company.status === "active" ? "Company archived; its open jobs were closed." : "Company reactivated.");
      await loadCompanies();
    } catch (companyError) {
      setError(companyError.message || "Unable to update the company.");
    }
  }

  async function deleteCompany(company) {
    if (!window.confirm(`Permanently delete "${company.name}"?`)) return;
    setError("");
    setNotice("");
    try {
      await requestJson(`/api/admin/companies/${company.id}`, { method: "DELETE" });
      setNotice("Company deleted.");
      await loadCompanies();
    } catch (companyError) {
      setError(companyError.message || "Unable to delete the company.");
    }
  }

  return (
    <section className="admin-section" aria-labelledby="admin-companies-title">
      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      {notice && <p className="admin-alert admin-alert--success" role="status">{notice}</p>}
      {isLoading ? <p className="admin-loading" role="status">Loading companies...</p> : (
        <>
          <div className="admin-section-heading">
            <div><p className="admin-eyebrow">HIRING ORGANIZATIONS</p><h2 id="admin-companies-title">Companies</h2></div>
          </div>
          <form className="admin-inline-form" onSubmit={addCompany}>
            <label htmlFor="admin-company-name">Company name</label>
            <input id="admin-company-name" required maxLength="150" value={companyName} onChange={(event) => setCompanyName(event.target.value)} />
            <button type="submit" className="admin-button" disabled={isSaving}>{isSaving ? "Saving..." : "Add company"}</button>
          </form>
          <div className="admin-record-list">
            {companies.map((company) => (
              <article className="admin-record" key={company.id}>
                <div className="admin-record__main">
                  <span className={`admin-status admin-status--${company.status}`}>{company.status}</span>
                  <h3>{company.name}</h3>
                  <p>{company.jobCount} jobs · {company.hrCount} HR accounts · {company.inviteCount} HR invites · {company.applicationCount} applications</p>
                </div>
                <div className="admin-actions">
                  <button type="button" className="admin-button admin-button--secondary" onClick={() => updateCompany(company)}>
                    {company.status === "active" ? "Archive" : "Reactivate"}
                  </button>
                  {company.jobCount + company.hrCount + company.inviteCount + company.applicationCount === 0 && (
                    <button type="button" className="admin-button admin-button--danger" onClick={() => deleteCompany(company)}>Delete</button>
                  )}
                </div>
              </article>
            ))}
            {!companies.length && <p className="admin-empty">No companies yet. Add one above.</p>}
          </div>
        </>
      )}
    </section>
  );
}

export default AdminCompanies;
