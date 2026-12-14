import React from 'react';
import InternshipListings, { filterInternships } from './InternshipListings';
import internshipCatalog from '../data/internships.json';

export const itInternships = internshipCatalog.filter(
    (internship) => internship.category === 'Information Technology'
);

const ItInternship = ({ search, ...applicationProps }) => {
    const jobs = filterInternships(itInternships, search);

    if (jobs.length === 0) {
        return null;
    }

    return (
        <section className="jobs-course" aria-labelledby="it-jobs-title">
            <h3 id="it-jobs-title">Information Technology internships</h3>
            <InternshipListings jobs={jobs} {...applicationProps} />
        </section>
    );
};

export default ItInternship;