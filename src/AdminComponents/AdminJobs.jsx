import React, { useCallback, useEffect, useState } from "react";
import { jsonOptions, requestJson } from "./adminApi";

const emptyJob = {
  title: "",
  companyId: "",
  categoryId: "",
  description: "",
  location: "",
  requirements: "",
  deadline: "",
  status: "open",
};

function AdminJobs() {
  const [jobs, setJobs] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [jobForm, setJobForm] = useState(emptyJob);
  const [editingJobId, setEditingJobId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadJobs = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [jobData, companyData, categoryData] = await Promise.all([
        requestJson("/api/internships?status=all&limit=100"),
        requestJson("/api/admin/companies?limit=100"),
        requestJson("/api/categories?limit=100"),
      ]);
      setJobs(jobData.internships);
      setCompanies(companyData.companies);
      setCategories(categoryData.categories);
    } catch (loadError) {
      setError(loadError.message || "Unable to load jobs.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  function updateJobForm(field, value) {
    setJobForm((previous) => ({ ...previous, [field]: value }));
  }

  function resetJobForm() {
    setEditingJobId("");
    setJobForm({
      ...emptyJob,
      companyId: companies.find((company) => company.status === "active")?.id || "",
      categoryId: categories[0]?.id || "",
    });
  }

  function editJob(job) {
    setEditingJobId(job.id);
    setJobForm({
      title: job.title,
      companyId: job.companyId || "",
      categoryId: job.categoryId,
      description: job.description,
      location: job.location,
      requirements: job.requirements.join("\n"),
      deadline: job.deadline || "",
      status: job.status,
    });
    setError("");
    setNotice("");
  }

  async function saveJob(event) {
    event.preventDefault();
    const company = companies.find((item) => item.id === jobForm.companyId);
    if (!company) {
      setError("Choose an active company for this job.");
      return;
    }
    const payload = {
      title: jobForm.title,
      organization: company.name,
      categoryId: jobForm.categoryId,
      description: jobForm.description,
      location: jobForm.location,
      requirements: jobForm.requirements.split("\n").map((item) => item.trim()).filter(Boolean),
      status: jobForm.status,
    };
    if (jobForm.deadline) payload.deadline = jobForm.deadline;
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      await requestJson(
        editingJobId ? `/api/internships/${editingJobId}` : "/api/internships",
        jsonOptions(editingJobId ? "PATCH" : "POST", payload)
      );
      setNotice(editingJobId ? "Job updated." : "Job added.");
      resetJobForm();
      await loadJobs();
    } catch (saveError) {
      setError(saveError.message || "Unable to save the job.");
    } finally {
      setIsSaving(false);
    }
  }

  async function changeJobStatus(job) {
    setError("");
    setNotice("");
    try {
      await requestJson(
        `/api/internships/${job.id}`,
        jsonOptions("PATCH", { status: job.status === "open" ? "closed" : "open" })
      );
      setNotice(job.status === "open" ? "Job closed." : "Job reopened.");
      await loadJobs();
    } catch (statusError) {
      setError(statusError.message || "Unable to update the job.");
    }
  }

  async function deleteJob(job) {
    if (!window.confirm(`Delete "${job.title}"? Jobs with applications will be closed instead.`)) return;
    setError("");
    setNotice("");
    try {
      const result = await requestJson(`/api/internships/${job.id}`, { method: "DELETE" });
      setNotice(result.archived ? "This job has applications, so it was closed instead of deleted." : "Job deleted.");
      await loadJobs();
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete the job.");
    }
  }

  return (
    <section className="admin-section" aria-labelledby="admin-jobs-title">
      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      {notice && <p className="admin-alert admin-alert--success" role="status">{notice}</p>}
      {isLoading ? <p className="admin-loading" role="status">Loading jobs...</p> : (
        <>
          <div className="admin-section-heading">
            <div>
              <p className="admin-eyebrow">LISTINGS</p>
              <h2 id="admin-jobs-title">Jobs</h2>
            </div>
          </div>
          <form className="admin-form admin-job-form" onSubmit={saveJob}>
            <h3>{editingJobId ? "Edit job" : "Add a job"}</h3>
            <div className="admin-form-grid">
              <label>Job title<input required maxLength="150" value={jobForm.title} onChange={(event) => updateJobForm("title", event.target.value)} /></label>
              <label>Company
                <select required value={jobForm.companyId} onChange={(event) => updateJobForm("companyId", event.target.value)}>
                  <option value="">Select a company</option>
                  {companies.filter((company) => company.status === "active").map((company) => (
                    <option key={company.id} value={company.id}>{company.name}</option>
                  ))}
                </select>
              </label>
              <label>Category
                <select required value={jobForm.categoryId} onChange={(event) => updateJobForm("categoryId", event.target.value)}>
                  <option value="">Select a course</option>
                  {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
              </label>
              <label>Location<input maxLength="200" value={jobForm.location} onChange={(event) => updateJobForm("location", event.target.value)} /></label>
              <label>Application deadline<input type="date" value={jobForm.deadline} onChange={(event) => updateJobForm("deadline", event.target.value)} /></label>
              <label>Status
                <select value={jobForm.status} onChange={(event) => updateJobForm("status", event.target.value)}>
                  <option value="open">Open</option>
                  <option value="closed">Closed</option>
                </select>
              </label>
              <label className="admin-form-grid__wide">Description<textarea required maxLength="5000" rows="3" value={jobForm.description} onChange={(event) => updateJobForm("description", event.target.value)} /></label>
              <label className="admin-form-grid__wide">Requirements (one per line)<textarea rows="3" value={jobForm.requirements} onChange={(event) => updateJobForm("requirements", event.target.value)} /></label>
            </div>
            <div className="admin-actions">
              <button type="submit" className="admin-button" disabled={isSaving}>{isSaving ? "Saving..." : editingJobId ? "Save changes" : "Add job"}</button>
              {editingJobId && <button type="button" className="admin-button admin-button--secondary" onClick={resetJobForm}>Cancel edit</button>}
            </div>
          </form>

          <div className="admin-record-list">
            {jobs.map((job) => (
              <article className="admin-record" key={job.id}>
                <div className="admin-record__main">
                  <span className={`admin-status admin-status--${job.status}`}>{job.status}</span>
                  <h3>{job.title}</h3>
                  <p>{job.organization} · {job.category} · {job.location || "Location not specified"}</p>
                </div>
                <div className="admin-actions">
                  <button type="button" className="admin-button admin-button--secondary" onClick={() => editJob(job)}>Edit</button>
                  <button type="button" className="admin-button admin-button--secondary" onClick={() => changeJobStatus(job)}>{job.status === "open" ? "Close" : "Reopen"}</button>
                  <button type="button" className="admin-button admin-button--danger" onClick={() => deleteJob(job)}>Delete</button>
                </div>
              </article>
            ))}
            {!jobs.length && <p className="admin-empty">No jobs yet. Add one above.</p>}
          </div>
        </>
      )}
    </section>
  );
}

export default AdminJobs;
