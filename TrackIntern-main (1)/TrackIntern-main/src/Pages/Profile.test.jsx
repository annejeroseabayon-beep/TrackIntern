import React from 'react';
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import Profile from './Profile';

test('shows the selected user profile fields', () => {
    render(
        <Profile
            user={{
                username: 'jane',
                displayName: 'Jane Doe',
                role: 'user',
                createdAt: '2026-01-15T00:00:00.000Z',
                updatedAt: '2026-02-01T00:00:00.000Z',
            }}
        />
    );

    expect(screen.getByRole('heading', { name: 'Jane Doe' })).toBeInTheDocument();
    expect(screen.getByText('@jane')).toBeInTheDocument();
    expect(screen.getByText('Account type')).toBeInTheDocument();
    expect(screen.getByText('Joined')).toBeInTheDocument();
});
