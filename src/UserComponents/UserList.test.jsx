import React from 'react';
import { render, screen } from '@testing-library/react';
import { apiFetch } from '../api';
import UserList from './UserList';

jest.mock('../api', () => ({
    apiFetch: jest.fn(),
}));

describe('UserList', () => {
    beforeEach(() => {
        localStorage.setItem('user', JSON.stringify({ uid: 'current-user' }));
        apiFetch.mockReset();
    });

    afterEach(() => {
        localStorage.clear();
    });

    it('shows sample profiles when the directory is empty', async () => {
        apiFetch.mockResolvedValue({
            ok: true,
            json: async () => ({ users: [] }),
        });

        render(<UserList />);

        expect(await screen.findByText('Amara Santos')).toBeTruthy();
        expect(screen.getByText('Mika Reyes')).toBeTruthy();
        expect(screen.getByText(/Showing sample profiles/)).toBeTruthy();
    });

    it('keeps API errors visible instead of showing sample profiles', async () => {
        apiFetch.mockRejectedValue(new Error('Directory unavailable.'));

        render(<UserList />);

        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toContain('Directory unavailable.');
        expect(screen.queryByText('Amara Santos')).toBeNull();
    });

    it('hides HR and administrator accounts from the People list', async () => {
        apiFetch.mockResolvedValue({
            ok: true,
            json: async () => ({
                users: [
                    { uid: 'student-2', username: 'student', displayName: 'Student Person', role: 'user' },
                    { uid: 'hr-1', username: 'hr', displayName: 'HR Person', role: 'hr' },
                    { uid: 'admin-1', username: 'admin', displayName: 'Admin Person', role: 'admin' },
                ],
            }),
        });

        render(<UserList />);

        expect(await screen.findByText('Student Person')).toBeTruthy();
        expect(screen.queryByText('HR Person')).toBeNull();
        expect(screen.queryByText('Admin Person')).toBeNull();
    });
});
