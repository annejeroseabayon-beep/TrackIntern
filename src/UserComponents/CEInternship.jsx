import React from 'react';
import InternshipListings, { filterInternships } from './InternshipListings';
import internshipCatalog from '../data/internships.json';

export const civilEngineeringInternships = internshipCatalog.filter(
    (internship) => internship.category === 'Civil Engineering'
);

const CEInternship = ({ search, ...applicationProps }) => {
    const jobs = filterInternships(civilEngineeringInternships, search);

    if (jobs.length === 0) {
        return null;
    }

    return (
        <section className="jobs-course" aria-labelledby="civil-engineering-jobs-title">
            <h3 id="civil-engineering-jobs-title">Civil Engineering internships</h3>
            <InternshipListings jobs={jobs} {...applicationProps} />
        </section>
    );
};

export default CEInternship;