import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { mockNavigate } from 'react-router-dom';
import { apiFetch } from '../api';
import Users from './Users';

jest.mock('react-router-dom', () => {
    const ReactModule = require('react');
    const navigate = jest.fn();
    const Link = ({ to, children, ...props }) => ReactModule.createElement(
        'a',
        { href: to, ...props },
        children
    );
    const NavLink = ({ end, ...props }) => ReactModule.createElement(Link, props);

    return {
        Link,
        NavLink,
        useNavigate: () => navigate,
        mockNavigate: navigate,
    };
});

jest.mock('../api', () => ({
    apiFetch: jest.fn(),
}));

const response = (data) => ({
    ok: true,
    json: async () => data,
});

describe('People messaging', () => {
    beforeEach(() => {
        localStorage.setItem('user', JSON.stringify({ uid: 'student-1' }));
        apiFetch.mockReset();
    });

    afterEach(() => {
        localStorage.clear();
    });

    it('creates a conversation and navigates to its message route', async () => {
        apiFetch
            .mockResolvedValueOnce(response({
                users: [{ uid: 'student-2', username: 'mika', displayName: 'Mika Flores' }],
            }))
            .mockResolvedValueOnce(response({
                id: 'conversation-1',
                participants: ['student-1', 'student-2'],
            }));

        render(<Users />);

        fireEvent.click(await screen.findByRole('button', { name: 'Message Mika Flores' }));

        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith('/messages/conversation-1', {
                state: { otherUser: { userId: 'student-2', username: 'Mika Flores' } },
            });
        });
        expect(apiFetch).toHaveBeenNthCalledWith(2, '/api/conversations', expect.objectContaining({
            method: 'POST',
            body: JSON.stringify({ recipientUid: 'student-2' }),
        }));
    });
});
