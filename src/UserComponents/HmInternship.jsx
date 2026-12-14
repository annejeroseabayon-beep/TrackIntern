import React from 'react';
import InternshipListings, { filterInternships } from './InternshipListings';
import internshipCatalog from '../data/internships.json';

export const hospitalityInternships = internshipCatalog.filter(
    (internship) => internship.category === 'Hospitality Management'
);

const HmInternship = ({ search, ...applicationProps }) => {
    const jobs = filterInternships(hospitalityInternships, search);

    if (jobs.length === 0) {
        return null;
    }

    return (
        <section className="jobs-course" aria-labelledby="hospitality-jobs-title">
            <h3 id="hospitality-jobs-title">Hospitality Management internships</h3>
            <InternshipListings jobs={jobs} {...applicationProps} />
        </section>
    );
};

export default HmInternship;