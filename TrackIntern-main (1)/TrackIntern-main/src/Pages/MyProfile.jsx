import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Profile from './Profile';
import './Profile.css';

const getStoredUser = () => {
    try {
        return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
        return null;
    }
};

const MyProfile = () => {
    const navigate = useNavigate();
    const [user, setUser] = useState(getStoredUser);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let isMounted = true;

        const loadProfile = async () => {
            try {
                const response = await fetch('/api/auth/me');
                if (response.status === 401) {
                    navigate('/', { replace: true });
                    return;
                }

                const data = await response.json();
                if (!response.ok) {
                    throw new Error(data?.error || 'Unable to load your profile.');
                }

                if (isMounted) {
                    setUser(data);
                    localStorage.setItem('user', JSON.stringify(data));
                }
            } catch (loadError) {
                if (isMounted) {
                    setError(loadError.message || 'Unable to load your profile.');
                }
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        loadProfile();
        return () => {
            isMounted = false;
        };
    }, [navigate]);

    return (
        <main className="jobs-page">
            <header className="jobs-header">
                <div className="jobs-brand">
                    <Link className="jobs-brand__mark" to="/profile" aria-label="View my profile" aria-current="page">T</Link>
                    <Link to="/Home" aria-label="TrackIntern home">TrackIntern</Link>
                </div>
                <nav className="jobs-nav" aria-label="Main navigation">
                    <Link to="/Home">Internships</Link>
                    <Link to="/users">People</Link>
                    <Link to="/attendance">Attendance</Link>
                </nav>
            </header>

            <section className="profile-page" aria-labelledby="my-profile-title">
                <p className="jobs-eyebrow">MY ACCOUNT</p>
                <h1 id="my-profile-title">My profile</h1>
                {loading && <p className="profile-placeholder" role="status">Loading your profile...</p>}
                {!loading && error && <p className="profile-placeholder profile-placeholder--error" role="alert">{error}</p>}
                {!loading && !error && user && <Profile user={user} />}
            </section>
        </main>
    );
};

export default MyProfile;
