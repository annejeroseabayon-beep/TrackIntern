import React from 'react';
import '@testing-library/jest-dom';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminDashboard from './AdminDashboard';

const originalFetch = global.fetch;

const response = (data, status = 200) => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
});

afterEach(() => {
    if (originalFetch) {
        global.fetch = originalFetch;
    } else {
        delete global.fetch;
    }
});

test('loads admin overview metrics from the API', async () => {
    global.fetch = jest.fn()
        .mockResolvedValueOnce(response({ username: 'admin', displayName: 'Admin', role: 'admin' }))
        .mockResolvedValueOnce(response({ users: [{ uid: '1', username: 'admin', role: 'admin', createdAt: '2026-01-01' }] }))
        .mockResolvedValueOnce(response({ categories: [{ id: '1', name: 'Engineering' }] }))
        .mockResolvedValueOnce(response({ internships: [{ id: '1', title: 'Intern', organization: 'Example', status: 'open', createdAt: '2026-01-01' }] }))
        .mockResolvedValueOnce(response({ attendance: [] }));

    render(
        <MemoryRouter initialEntries={['/admin']}>
            <AdminDashboard />
        </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'Dashboard overview' })).toBeInTheDocument();
    expect(screen.getByText('Registered people')).toBeInTheDocument();
    expect(screen.getByText('Open internships')).toBeInTheDocument();
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(5));
});

test('does not request admin data for a regular account', async () => {
    global.fetch = jest.fn()
        .mockResolvedValueOnce(response({ username: 'person', role: 'user' }));

    render(
        <MemoryRouter initialEntries={['/admin']}>
            <AdminDashboard />
        </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Administrator access is required');
    expect(global.fetch).toHaveBeenCalledTimes(1);
});
