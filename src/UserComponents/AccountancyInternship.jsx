import React from 'react';
import InternshipListings, { filterInternships } from './InternshipListings';
import internshipCatalog from '../data/internships.json';

export const accountancyInternships = internshipCatalog.filter(
    (internship) => internship.category === 'Accountancy'
);

const AccountancyInternship = ({ search, ...applicationProps }) => {
    const jobs = filterInternships(accountancyInternships, search);

    if (jobs.length === 0) {
        return null;
    }

    return (
        <section className="jobs-course" aria-labelledby="accountancy-jobs-title">
            <h3 id="accountancy-jobs-title">Accountancy internships</h3>
            <InternshipListings jobs={jobs} {...applicationProps} />
        </section>
    );
};

export default AccountancyInternship;