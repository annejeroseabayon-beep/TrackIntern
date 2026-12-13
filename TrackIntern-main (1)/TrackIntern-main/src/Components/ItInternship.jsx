import React from 'react';
import InternshipListings, { filterInternships } from './InternshipListings';

export const itInternships = [
    {
        id: 'it-frontend',
        title: 'Frontend Developer Intern',
        company: 'Brightbyte Studio',
        category: 'Information Technology',
        location: 'Makati City',
        schedule: 'Hybrid',
        allowance: '₱8,000 / month',
        description: 'Help build responsive web experiences and learn from a collaborative product team.',
        tags: ['React', 'UI development', 'Web'],
    },
    {
        id: 'it-qa',
        title: 'Software QA Intern',
        company: 'Pixeltrail Technologies',
        category: 'Information Technology',
        location: 'Taguig City',
        schedule: 'Hybrid',
        allowance: '₱7,000 / month',
        description: 'Test new app features, document bugs, and help the team improve product quality.',
        tags: ['Software testing', 'QA', 'Documentation'],
    },
    {
        id: 'it-support',
        title: 'IT Support Intern',
        company: 'Metroline Solutions',
        category: 'Information Technology',
        location: 'Manila',
        schedule: 'On-site',
        allowance: '₱6,500 / month',
        description: 'Assist with device setup, basic troubleshooting, and internal technical support requests.',
        tags: ['Troubleshooting', 'Hardware', 'Help desk'],
    },
];

const ItInternship = ({ search }) => {
    const jobs = filterInternships(itInternships, search);

    if (jobs.length === 0) {
        return null;
    }

    return (
        <section className="jobs-course" aria-labelledby="it-jobs-title">
            <h3 id="it-jobs-title">Information Technology internships</h3>
            <InternshipListings jobs={jobs} />
        </section>
    );
};

export default ItInternship;