import React from 'react';
import InternshipListings, { filterInternships } from './InternshipListings';

export const civilEngineeringInternships = [
    {
        id: 'civil-site',
        title: 'Construction Site Intern',
        company: 'Groundwork Design Group',
        category: 'Civil Engineering',
        location: 'Pasig City',
        schedule: 'On-site',
        allowance: '₱7,500 / month',
        description: 'Join site visits, update daily progress logs, and support project engineers with documentation.',
        tags: ['Site work', 'Construction', 'Reports'],
    },
    {
        id: 'civil-cad',
        title: 'CAD Drafting Intern',
        company: 'Arcstone Infrastructure',
        category: 'Civil Engineering',
        location: 'Mandaluyong City',
        schedule: 'Hybrid',
        allowance: '₱8,000 / month',
        description: 'Assist the design team with drawing revisions and organized plan-set preparation.',
        tags: ['AutoCAD', 'Drafting', 'Design'],
    },
    {
        id: 'civil-quantity',
        title: 'Quantity Surveying Intern',
        company: 'Buildwell Contractors',
        category: 'Civil Engineering',
        location: 'Taguig City',
        schedule: 'On-site',
        allowance: '₱6,500 / month',
        description: 'Help measure quantities, organize estimates, and keep project cost records up to date.',
        tags: ['Estimating', 'Cost tracking', 'Excel'],
    },
];

const CEInternship = ({ search }) => {
    const jobs = filterInternships(civilEngineeringInternships, search);

    if (jobs.length === 0) {
        return null;
    }

    return (
        <section className="jobs-course" aria-labelledby="civil-engineering-jobs-title">
            <h3 id="civil-engineering-jobs-title">Civil Engineering internships</h3>
            <InternshipListings jobs={jobs} />
        </section>
    );
};

export default CEInternship;