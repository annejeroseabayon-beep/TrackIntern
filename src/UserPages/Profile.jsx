import React from 'react';
import StudentLayout from '../UserComponents/StudentLayout';
import './Home.css';

function getStoredUser() {
    try {
        return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
        return null;
    }
}

function Profile() {
    const user = getStoredUser();
    const displayName = user?.displayName || user?.username || 'User';

    return (
        <StudentLayout>
            <section className="profile-content" aria-labelledby="profile-title">
                <p className="jobs-eyebrow">ACCOUNT</p>
                <div className="profile-card">
                    {user ? (
                        <>
                            <span className="profile-card__avatar" aria-hidden="true">
                                {displayName.charAt(0).toUpperCase()}
                            </span>
                            <h1 id="profile-title">{displayName}</h1>
                            <p>Username: {user.username || 'Not provided'}</p>
                            {user.role && <p>Account type: {user.role}</p>}
                        </>
                    ) : (
                        <>
                            <h1 id="profile-title">Profile</h1>
                            <p role="status">No user is currently signed in.</p>
                        </>
                    )}
                </div>
            </section>
        </StudentLayout>
    );
}

export default Profile;
