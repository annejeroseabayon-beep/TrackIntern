import React from 'react';
import { Link } from 'react-router-dom';
import UserList from '../Components/UserList';
import LogoutButton from '../Components/LogoutButton';
import './Home.css';

const Users = () => (
    <main className="jobs-page">
        <header className="jobs-header">
            <Link className="jobs-brand" to="/Home" aria-label="TrackIntern home">
                <span className="jobs-brand__mark" aria-hidden="true">T</span>
                <span>TrackIntern</span>
            </Link>
            <nav className="jobs-nav" aria-label="Main navigation">
                <Link to="/Home">Internships</Link>
                <Link to="/users" aria-current="page">People</Link>
                <Link to="/attendance">Attendance</Link>
                <LogoutButton className="jobs-logout" />
            </nav>
        </header>

        <section className="people-content" aria-labelledby="people-title">
            <p className="jobs-eyebrow">COMMUNITY</p>
            <h1 id="people-title">People</h1>
            <p>Find other TrackIntern users by name or email.</p>
            <UserList />
        </section>
    </main>
);

export default Users;