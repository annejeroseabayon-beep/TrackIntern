import React from 'react';
import InternshipListings, { filterInternships } from './InternshipListings';

export const hospitalityInternships = [
    {
        id: 'hospitality-front-desk',
        title: 'Front Office Intern',
        company: 'Harborlight Hotel',
        category: 'Hospitality Management',
        location: 'Manila',
        schedule: 'On-site',
        allowance: '₱5,500 / month',
        description: 'Learn front desk operations while assisting guests with check-in and general enquiries.',
        tags: ['Guest services', 'Front office', 'Communication'],
    },
    {
        id: 'hospitality-events',
        title: 'Events Coordination Intern',
        company: 'The Garden Venue',
        category: 'Hospitality Management',
        location: 'Quezon City',
        schedule: 'On-site',
        allowance: '₱6,000 / month',
        description: 'Support event preparations, supplier coordination, and on-the-day guest arrangements.',
        tags: ['Events', 'Coordination', 'Customer care'],
    },
    {
        id: 'hospitality-food',
        title: 'Food and Beverage Intern',
        company: 'Saffron Table Group',
        category: 'Hospitality Management',
        location: 'Makati City',
        schedule: 'On-site',
        allowance: '₱5,000 / month',
        description: 'Get hands-on experience supporting restaurant service and daily hospitality operations.',
        tags: ['Food service', 'Restaurant', 'Operations'],
    },
];

const HmInternship = ({ search }) => {
    const jobs = filterInternships(hospitalityInternships, search);

    if (jobs.length === 0) {
        return null;
    }

    return (
        <section className="jobs-course" aria-labelledby="hospitality-jobs-title">
            <h3 id="hospitality-jobs-title">Hospitality Management internships</h3>
            <InternshipListings jobs={jobs} />
        </section>
    );
};

export default HmInternship;