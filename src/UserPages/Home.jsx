import React, { useEffect, useMemo, useState } from "react";
import AccountancyInternship, { accountancyInternships } from "../UserComponents/AccountancyInternship";
import Categories from "../UserComponents/Categories";
import CEInternship, { civilEngineeringInternships } from "../UserComponents/CEInternship";
import HmInternship, { hospitalityInternships } from "../UserComponents/HmInternship";
import ItInternship, { itInternships } from "../UserComponents/ItInternship";
import { filterInternships } from "../UserComponents/InternshipListings";
import StudentLayout from "../UserComponents/StudentLayout";
import { apiFetch } from "../api";
import "./Home.css";

async function readApplicationResponse(response, fallbackMessage) {
    const responseText = await response.text();
    let data;
    try {
        data = responseText ? JSON.parse(responseText) : {};
    } catch {
        throw new Error(response.ok ? "The server returned an invalid response." : fallbackMessage);
    }

    if (!response.ok) {
        if (response.status === 401) {
            throw new Error("Log in to apply for internships.");
        }
        throw new Error(data?.error || fallbackMessage);
    }
    return data;
}

const courses = [
    { category: "Information Technology", Component: ItInternship, jobs: itInternships },
    { category: "Accountancy", Component: AccountancyInternship, jobs: accountancyInternships },
    { category: "Civil Engineering", Component: CEInternship, jobs: civilEngineeringInternships },
    { category: "Hospitality Management", Component: HmInternship, jobs: hospitalityInternships },
];

const Home = () => {
    const [search, setSearch] = useState("");
    const [applications, setApplications] = useState([]);
    const [isLoadingApplications, setIsLoadingApplications] = useState(true);
    const [applyingId, setApplyingId] = useState("");
    const [pendingApplication, setPendingApplication] = useState(null);
    const [resumeFile, setResumeFile] = useState(null);
    const [applicationError, setApplicationError] = useState("");
    const [category, setCategory] = useState(
        () => localStorage.getItem("selectedCourse") || "All fields"
    );

    useEffect(() => {
        let isMounted = true;

        async function loadApplications() {
            try {
                const response = await apiFetch("/api/applications?limit=100");
                const data = await readApplicationResponse(response, "Unable to load your applications.");
                if (!Array.isArray(data.applications)) {
                    throw new Error("The server returned an invalid application list.");
                }
                if (isMounted) {
                    setApplications(data.applications);
                    setApplicationError("");
                }
            } catch (loadError) {
                if (isMounted) {
                    setApplicationError(loadError.message || "Unable to load your applications.");
                }
            } finally {
                if (isMounted) setIsLoadingApplications(false);
            }
        }

        loadApplications();
        return () => {
            isMounted = false;
        };
    }, []);

    const appliedIds = useMemo(
        () => new Set(applications.map((application) => application.internshipId)),
        [applications]
    );

    function applyToInternship(internship) {
        setPendingApplication(internship);
        setResumeFile(null);
        setApplicationError("");
    }

    async function submitApplication(event) {
        event.preventDefault();
        if (!pendingApplication) return;
        setApplyingId(pendingApplication.id);
        setApplicationError("");
        try {
            const formData = new FormData();
            formData.append("internshipId", pendingApplication.id);
            if (resumeFile) formData.append("resume", resumeFile);
            const response = await apiFetch("/api/applications", {
                method: "POST",
                body: formData,
            });
            const application = await readApplicationResponse(response, "Unable to submit your application.");
            if (
                typeof application.id !== "string" ||
                application.internshipId !== pendingApplication.id
            ) {
                throw new Error("The server returned an invalid application.");
            }
            setApplications((previousApplications) => (
                previousApplications.some((item) => item.id === application.id)
                    ? previousApplications
                    : [application, ...previousApplications]
            ));
            setPendingApplication(null);
            setResumeFile(null);
        } catch (applyError) {
            setApplicationError(applyError.message || "Unable to submit your application.");
        } finally {
            setApplyingId("");
        }
    }

    const visibleCourses = useMemo(
        () => courses.filter((course) => category === "All fields" || course.category === category),
        [category]
    );
    const visibleJobCount = visibleCourses.reduce(
        (count, course) => count + filterInternships(course.jobs, search).length,
        0
    );

    return (
        <StudentLayout>
            <section className="jobs-content" aria-labelledby="jobs-title">
                <div className="jobs-filters">
                    <label className="jobs-search">
                        <span className="jobs-search__icon" aria-hidden="true">⌕</span>
                        <span className="jobs-visually-hidden">Search internships</span>
                        <input
                            type="search"
                            placeholder="Search role, company, or location"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </label>
                    <Categories value={category} onChange={setCategory} />
                </div>

                <div className="jobs-section-heading">
                    <div>
                        <p className="jobs-eyebrow">OPPORTUNITIES</p>
                        <h2 id="jobs-title">Internships to explore</h2>
                    </div>
                </div>

                {applicationError && !pendingApplication && (
                    <p className="jobs-application-error" role="alert">{applicationError}</p>
                )}

                {visibleJobCount > 0 ? (
                    visibleCourses.map(({ category: courseCategory, Component }) => (
                        <Component
                            key={courseCategory}
                            search={search}
                            appliedIds={appliedIds}
                            applyingId={applyingId}
                            isLoadingApplications={isLoadingApplications}
                            onApply={applyToInternship}
                        />
                    ))
                ) : (
                    <div className="jobs-empty">
                        <span aria-hidden="true">⌕</span>
                        <h3>No sample internships found</h3>
                        <p>Try a different search or choose another field.</p>
                    </div>
                )}
            </section>
            {pendingApplication && (
                <div className="application-dialog-backdrop">
                    <section
                        className="application-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="application-dialog-title"
                    >
                        <h2 id="application-dialog-title">Apply to {pendingApplication.title}</h2>
                        <p>{pendingApplication.company}</p>
                        <form onSubmit={submitApplication}>
                            <label htmlFor="application-resume">Resume (optional)</label>
                            <input
                                id="application-resume"
                                type="file"
                                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                onChange={(event) => setResumeFile(event.target.files?.[0] || null)}
                            />
                            <p>PDF, DOC, or DOCX; maximum 10 MB.</p>
                            {applicationError && <p className="jobs-application-error" role="alert">{applicationError}</p>}
                            <div className="application-dialog__actions">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPendingApplication(null);
                                        setApplicationError("");
                                    }}
                                    disabled={Boolean(applyingId)}
                                >
                                    Cancel
                                </button>
                                <button type="submit" disabled={Boolean(applyingId)}>
                                    {applyingId ? "Submitting..." : "Submit application"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
            <footer className="jobs-footer">TrackIntern <span></span></footer>
        </StudentLayout>
    );
};

export default Home;