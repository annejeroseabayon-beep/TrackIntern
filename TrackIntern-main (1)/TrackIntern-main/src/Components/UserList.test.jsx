import React from 'react';
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import UserList from './UserList';

const originalFetch = global.fetch;

afterEach(() => {
    if (originalFetch) {
        global.fetch = originalFetch;
    } else {
        delete global.fetch;
    }
});

test('selecting a person passes their account details to the profile view', async () => {
    const user = {
        uid: 'user-1',
        username: 'jane',
        displayName: 'Jane Doe',
        role: 'user',
        createdAt: '2026-01-15T00:00:00.000Z',
        updatedAt: '2026-02-01T00:00:00.000Z',
    };
    const onSelectUser = jest.fn();
    global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ users: [user] }),
    });

    render(<UserList onSelectUser={onSelectUser} />);
    fireEvent.click(await screen.findByRole('button', { name: 'View profile of Jane Doe' }));

    expect(onSelectUser).toHaveBeenCalledWith(user);
});
