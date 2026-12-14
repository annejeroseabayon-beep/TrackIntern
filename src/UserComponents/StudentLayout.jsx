import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import LogoutButton from './LogoutButton';
import './StudentLayout.css';

function getStoredUser() {
    try {
        return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
        return null;
    }
}

function StudentLayout({ children }) {
    const user = getStoredUser();
    const profileName = user?.displayName || user?.username || 'Profile';
    const profileInitial = profileName.charAt(0).toUpperCase();

    return (
        <div className="jobs-layout">
            <aside className="jobs-sidebar">
                <Link className="jobs-brand" to="/Home" aria-label="TrackIntern home">
                    <span className="jobs-brand__mark" aria-hidden="true">T</span>
                    <span className="jobs-sidebar__brand-name">TrackIntern</span>
                </Link>
                <nav className="jobs-sidebar__nav" aria-label="Main navigation">
                    <NavLink to="/Home" end title="Internships" aria-label="Internships">
                        <span className="jobs-sidebar__icon" aria-hidden="true">⌂</span>
                        <span>Internships</span>
                    </NavLink>
                    <NavLink to="/users" title="People" aria-label="People">
                        <span className="jobs-sidebar__icon" aria-hidden="true">♙</span>
                        <span>People</span>
                    </NavLink>
                    <NavLink to="/attendance" title="Attendance" aria-label="Attendance">
                        <span className="jobs-sidebar__icon" aria-hidden="true">▦</span>
                        <span>Attendance</span>
                    </NavLink>
                    <NavLink to="/inbox" title="Inbox" aria-label="Inbox">
                        <span className="jobs-sidebar__icon" aria-hidden="true">✉</span>
                        <span>Inbox</span>
                    </NavLink>
                </nav>
                <div className="jobs-sidebar__footer">
                    <Link
                        className="jobs-sidebar__profile"
                        to="/profile"
                        title={profileName}
                        aria-label={`View profile: ${profileName}`}
                    >
                        <span className="jobs-sidebar__avatar" aria-hidden="true">{profileInitial}</span>
                        <span className="jobs-sidebar__profile-name">{profileName}</span>
                    </Link>
                    <LogoutButton className="jobs-sidebar__logout" />
                </div>
            </aside>
            <main className="jobs-page">{children}</main>
        </div>
    );
}

export default StudentLayout;
