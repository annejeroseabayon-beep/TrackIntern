import React from 'react';
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Home from './Home';

test('choosing HM after login shows only Hospitality Management internships', () => {
    render(
        <MemoryRouter initialEntries={['/home?recommend=1']}>
            <Routes>
                <Route path="/home" element={<Home />} />
            </Routes>
        </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /HM Hospitality Management/i }));

    expect(screen.getByRole('heading', { name: 'Hospitality Management internships' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Accountancy internships' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Civil Engineering internships' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Information Technology internships' })).not.toBeInTheDocument();
});
