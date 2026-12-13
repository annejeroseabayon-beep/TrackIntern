import React from 'react';

export const filterInternships = (jobs, search) => {
    const query = search.trim().toLowerCase();

    return jobs.filter((job) => [
        job.title,
        job.company,
        job.category,
        job.location,
        ...job.tags,
    ].join(' ').toLowerCase().includes(query));
};

const InternshipListings = ({ jobs }) => (
    <div className="jobs-grid">
        {jobs.map((job) => (
            <article className="job-card" key={job.id}>
                <div className="job-card__topline">
                    <span className="job-category">{job.category}</span>
                </div>
                <h3>{job.title}</h3>
                <p className="job-company">{job.company}</p>
                <p className="job-description">{job.description}</p>
                <div className="job-tags">
                    {job.tags.map((tag) => <span key={tag}>{tag}</span>)}
                </div>
                <div className="job-card__details">
                    <span><span aria-hidden="true">⌖</span> {job.location}</span>
                </div>
                <div className="job-card__footer">
                    <span className="job-allowance">{job.allowance}</span>
                </div>
            </article>
        ))}
    </div>
);

export default InternshipListings;
