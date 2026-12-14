import React from 'react';

export const filterInternships = (jobs, search) => {
    const query = search.trim().toLowerCase();

    return jobs.filter((job) => [
        job.title,
        job.company || job.organization,
        job.category,
        job.location,
        ...(job.tags || job.requirements || []),
    ].join(' ').toLowerCase().includes(query));
};

const InternshipListings = ({
    jobs,
    appliedIds = new Set(),
    applyingId,
    isLoadingApplications = false,
    onApply,
}) => (
    <div className="jobs-grid">
        {jobs.map((job) => (
            <article className="job-card" key={job.id}>
                <div className="job-card__topline">
                    <span className="job-category">{job.category}</span>
                </div>
                <h3>{job.title}</h3>
                <p className="job-company">{job.company || job.organization}</p>
                <p className="job-description">{job.description}</p>
                <div className="job-tags">
                {(job.tags || job.requirements || []).map((tag) => <span key={tag}>{tag}</span>)}
                </div>
                {onApply && (
                    <div className="job-application-action">
                        {appliedIds.has(job.id) ? (
                            <span className="job-application-status">Applied</span>
                        ) : (
                            <button
                                type="button"
                                onClick={() => onApply(job)}
                                disabled={isLoadingApplications || Boolean(applyingId)}
                            >
                                {applyingId === job.id ? 'Applying...' : 'Apply'}
                            </button>
                        )}
                    </div>
                )}
            </article>
        ))}
    </div>
);

export default InternshipListings;
