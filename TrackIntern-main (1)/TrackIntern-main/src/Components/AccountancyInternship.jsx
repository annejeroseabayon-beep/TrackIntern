import React from 'react';
import InternshipListings, { filterInternships } from './InternshipListings';

export const accountancyInternships = [
    {
        id: 'accountancy-audit',
        title: 'Audit Assistant Intern',
        company: 'Northstar Accounting Co.',
        category: 'Accountancy',
        location: 'Quezon City',
        schedule: 'On-site',
        allowance: '₱6,000 / month',
        description: 'Help prepare audit schedules, organize supporting documents, and check transaction records.',
        tags: ['Auditing', 'Excel', 'Documentation'],
    },
    {
        id: 'accountancy-tax',
        title: 'Tax Preparation Intern',
        company: 'Ledger & Lane Advisory',
        category: 'Accountancy',
        location: 'Makati City',
        schedule: 'Hybrid',
        allowance: '₱7,000 / month',
        description: 'Support the tax team with research, client files, and preparation of basic tax worksheets.',
        tags: ['Tax', 'Research', 'Spreadsheets'],
    },
    {
        id: 'accountancy-payables',
        title: 'Accounts Payable Intern',
        company: 'Cedar Retail Group',
        category: 'Accountancy',
        location: 'Pasig City',
        schedule: 'On-site',
        allowance: '₱5,500 / month',
        description: 'Assist with invoice tracking, payment records, and routine account reconciliations.',
        tags: ['Bookkeeping', 'Invoices', 'Reconciliation'],
    },
];

const AccountancyInternship = ({ search }) => {
    const jobs = filterInternships(accountancyInternships, search);

    if (jobs.length === 0) {
        return null;
    }

    return (
        <section className="jobs-course" aria-labelledby="accountancy-jobs-title">
            <h3 id="accountancy-jobs-title">Accountancy internships</h3>
            <InternshipListings jobs={jobs} />
        </section>
    );
};

export default AccountancyInternship;