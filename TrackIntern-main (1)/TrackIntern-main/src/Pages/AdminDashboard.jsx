import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './AdminDashboard.css';

const loadJson = async (response) => {
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data?.error || `Request failed (${response.status}).`);
    }
    return data;
};

const formatDate = (value) => {
    if (!value) return 'Date unavailable';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleDateString();
};

const AdminDashboard = () => {
    const [profile, setProfile] = useState(null);
    const [dashboard, setDashboard] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        let isMounted = true;

        const loadDashboard = async () => {
            try {
                const profileResponse = await fetch('/api/auth/me');
                if (profileResponse.status === 401) {
                    navigate('/', { replace: true });
                    return;
                }
                const currentProfile = await loadJson(profileResponse);
                if (currentProfile.role !== 'admin') {
                    if (isMounted) {
                        setError('Administrator access is required to view this page.');
                        setLoading(false);
                    }
                    return;
                }

                const responses = await Promise.all([
                    fetch('/api/users?limit=100'),
                    fetch('/api/categories?limit=100'),
                    fetch('/api/internships?status=all&limit=100'),
                    fetch('/api/attendance?limit=100'),
                ]);
                const [usersData, categoriesData, internshipsData, attendanceData] =
                    await Promise.all(responses.map(loadJson));

                if (isMounted) {
                    setProfile(currentProfile);
                    setDashboard({
                        users: usersData.users,
                        categories: categoriesData.categories,
                        internships: internshipsData.internships,
                        attendance: attendanceData.attendance,
                    });
                }
            } catch (loadError) {
                if (isMounted) {
                    setError(loadError.message || 'Unable to load the admin dashboard.');
                }
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        loadDashboard();
        return () => {
            isMounted = false;
        };
    }, [navigate]);

    if (loading) {
        return <main className="admin-page"><p className="admin-state" role="status">Loading dashboard...</p></main>;
    }

    if (error) {
        return (
            <main className="admin-page">
                <section className="admin-message" role="alert">
                    <p className="admin-eyebrow">TRACKINTERN ADMIN</p>
                    <h1>Dashboard unavailable</h1>
                    <p>{error}</p>
                    <Link to="/Home">Back to internships</Link>
                </section>
            </main>
        );
    }

    if (!dashboard) return null;

    const today = new Date().toISOString().slice(0, 10);
    const openInternships = dashboard.internships.filter((internship) => internship.status === 'open').length;
    const closedInternships = dashboard.internships.filter((internship) => internship.status === 'closed').length;
    const todaysAttendance = dashboard.attendance.filter((record) => record.date === today).length;
    const recentUsers = [...dashboard.users]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5);
    const recentInternships = [...dashboard.internships]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5);

    return (
        <main className="admin-page">
            <header className="admin-header">
                <div className="admin-brand">
                    <Link className="admin-brand__mark" to="/profile" aria-label="View my profile">T</Link>
                    <Link to="/Home" aria-label="TrackIntern home">TrackIntern</Link>
                </div>
                <nav className="admin-nav" aria-label="Admin navigation">
                    <Link to="/admin" aria-current="page">Overview</Link>
                    <Link to="/Home">Internships</Link>
                    <Link to="/users">People</Link>
                    <Link to="/attendance">Attendance</Link>
                </nav>
                <div className="admin-account">
                    <span className="admin-account__avatar" aria-hidden="true">
                        {(profile.displayName || profile.username || 'A').charAt(0).toUpperCase()}
                    </span>
                    <span>{profile.displayName || profile.username}</span>
                    <span className="admin-account__role">Admin</span>
                </div>
            </header>

            <section className="admin-content">
                <div className="admin-title-row">
                    <div>
                        <p className="admin-eyebrow">ADMINISTRATION</p>
                        <h1>Dashboard overview</h1>
                        <p className="admin-subtitle">A snapshot of your TrackIntern community and opportunities.</p>
                    </div>
                    <span className="admin-date">{new Date().toLocaleDateString(undefined, {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                    })}</span>
                </div>

                <section className="admin-stats" aria-label="Platform statistics">
                    <article className="admin-stat">
                        <span className="admin-stat__label">Registered people</span>
                        <strong>{dashboard.users.length}</strong>
                        <span className="admin-stat__note">All accounts</span>
                    </article>
                    <article className="admin-stat">
                        <span className="admin-stat__label">Open internships</span>
                        <strong>{openInternships}</strong>
                        <span className="admin-stat__note">{closedInternships} closed</span>
                    </article>
                    <article className="admin-stat">
                        <span className="admin-stat__label">Categories</span>
                        <strong>{dashboard.categories.length}</strong>
                        <span className="admin-stat__note">Opportunity fields</span>
                    </article>
                    <article className="admin-stat">
                        <span className="admin-stat__label">Attendance today</span>
                        <strong>{todaysAttendance}</strong>
                        <span className="admin-stat__note">Records for today</span>
                    </article>
                </section>

                <section className="admin-shortcuts" aria-label="Admin shortcuts">
                    <Link to="/users"><span aria-hidden="true">01</span><strong>Manage people</strong><small>View the community</small><span aria-hidden="true">→</span></Link>
                    <Link to="/attendance"><span aria-hidden="true">02</span><strong>Attendance</strong><small>Review attendance records</small><span aria-hidden="true">→</span></Link>
                    <Link to="/Home"><span aria-hidden="true">03</span><strong>Internships</strong><small>Browse opportunities</small><span aria-hidden="true">→</span></Link>
                </section>

                <div className="admin-panels">
                    <section className="admin-panel" aria-labelledby="admin-users-title">
                        <div className="admin-panel__heading">
                            <div>
                                <p className="admin-eyebrow">COMMUNITY</p>
                                <h2 id="admin-users-title">Recently joined</h2>
                            </div>
                            <Link to="/users">View people</Link>
                        </div>
                        {recentUsers.length ? (
                            <ul className="admin-list">
                                {recentUsers.map((user) => (
                                    <li key={user.uid}>
                                        <span className="admin-list__avatar" aria-hidden="true">
                                            {(user.displayName || user.username || '?').charAt(0).toUpperCase()}
                                        </span>
                                        <span className="admin-list__main">
                                            <strong>{user.displayName || user.username}</strong>
                                            <small>@{user.username}</small>
                                        </span>
                                        <span className={`admin-badge${user.role === 'admin' ? ' admin-badge--admin' : ''}`}>{user.role}</span>
                                        <time>{formatDate(user.createdAt)}</time>
                                    </li>
                                ))}
                            </ul>
                        ) : <p className="admin-empty">No accounts have been registered yet.</p>}
                    </section>

                    <section className="admin-panel" aria-labelledby="admin-internships-title">
                        <div className="admin-panel__heading">
                            <div>
                                <p className="admin-eyebrow">OPPORTUNITIES</p>
                                <h2 id="admin-internships-title">Recently added</h2>
                            </div>
                            <Link to="/Home">View listings</Link>
                        </div>
                        {recentInternships.length ? (
                            <ul className="admin-list">
                                {recentInternships.map((internship) => (
                                    <li key={internship.id}>
                                        <span className="admin-list__avatar admin-list__avatar--job" aria-hidden="true">↗</span>
                                        <span className="admin-list__main">
                                            <strong>{internship.title}</strong>
                                            <small>{internship.organization}</small>
                                        </span>
                                        <span className={`admin-badge${internship.status === 'open' ? ' admin-badge--open' : ''}`}>{internship.status}</span>
                                        <time>{formatDate(internship.createdAt)}</time>
                                    </li>
                                ))}
                            </ul>
                        ) : <p className="admin-empty">No internship listings have been added yet.</p>}
                    </section>
                </div>
            </section>
        </main>
    );
};

export default AdminDashboard;
