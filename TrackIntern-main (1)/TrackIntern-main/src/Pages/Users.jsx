import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import UserList from '../Components/UserList';
import Profile from './Profile';
import './Home.css';

const Users = () => {
    const [selectedUser, setSelectedUser] = useState(null);

    return (
        <main className="jobs-page">
            <header className="jobs-header">
                <div className="jobs-brand">
                    <Link className="jobs-brand__mark" to="/profile" aria-label="View my profile">T</Link>
                    <Link to="/Home" aria-label="TrackIntern home">TrackIntern</Link>
                </div>
                <nav className="jobs-nav" aria-label="Main navigation">
                    <Link to="/Home">Internships</Link>
                    <Link to="/users" aria-current="page">People</Link>
                    <Link to="/attendance">Attendance</Link>
                </nav>
            </header>

            <section className="people-content" aria-labelledby="people-title">
                <p className="jobs-eyebrow">COMMUNITY</p>
                <h1 id="people-title">People</h1>
                <p>Select a person to view their profile details.</p>
                <div className="people-layout">
                    <UserList onSelectUser={setSelectedUser} selectedUserId={selectedUser?.uid} />
                    {selectedUser ? (
                        <Profile user={selectedUser} />
                    ) : (
                        <aside className="profile-placeholder" aria-live="polite">
                            <span aria-hidden="true">↖</span>
                            <h2>Select a person</h2>
                            <p>Their profile details will appear here.</p>
                        </aside>
                    )}
                </div>
            </section>
        </main>
    );
};

export default Users;