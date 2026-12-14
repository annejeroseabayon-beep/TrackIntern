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
    const selectedCourse = localStorage.getItem('selectedCourse');
    const accountRole = user?.role || 'Student';

    return (
        <StudentLayout>
            <section className="profile-content" aria-labelledby="profile-title">
                <article className="profile-card">
                    {user ? (
                        <>
                            <aside className="profile-card__sidebar">
                                <span className="profile-card__avatar" aria-hidden="true">
                                    {displayName.charAt(0).toUpperCase()}
                                </span>
                                <p className="profile-card__eyebrow">TRACKINTERN MEMBER</p>
                                <div className="profile-card__quick-details">
                                    <div>
                                        <span>Username</span>
                                        <strong>@{user.username || 'not-provided'}</strong>
                                    </div>
                                    <div>
                                        <span>Account type</span>
                                        <strong>{accountRole}</strong>
                                    </div>
                                    {user.email && (
                                        <div>
                                            <span>Email</span>
                                            <strong>{user.email}</strong>
                                        </div>
                                    )}
                                    {selectedCourse && (
                                        <div>
                                            <span>Course</span>
                                            <strong>{selectedCourse}</strong>
                                        </div>
                                    )}
                                </div>
                            </aside>

                            <div className="profile-card__main">
                                <header className="profile-card__header">
                                    <p>Student Profile</p>
                                    <h1 id="profile-title">{displayName}</h1>
                                </header>

                                <section className="profile-section" aria-labelledby="profile-overview-title">
                                    <h2 id="profile-overview-title">Profile Overview</h2>
                                    <p>
                                        TrackIntern member focused on finding internship opportunities,
                                        building professional connections, and tracking career progress.
                                    </p>
                                </section>

                                <section className="profile-section" aria-labelledby="profile-details-title">
                                    <h2 id="profile-details-title">Account Details</h2>
                                    <dl className="profile-details">
                                        <div>
                                            <dt>Name</dt>
                                            <dd>{displayName}</dd>
                                        </div>
                                        <div>
                                            <dt>Username</dt>
                                            <dd>{user.username || 'Not provided'}</dd>
                                        </div>
                                        <div>
                                            <dt>Account type</dt>
                                            <dd>{accountRole}</dd>
                                        </div>
                                        <div>
                                            <dt>Selected course</dt>
                                            <dd>{selectedCourse || 'Not selected'}</dd>
                                        </div>
                                    </dl>
                                </section>
                            </div>
                        </>
                    ) : (
                        <div className="profile-card__empty">
                            <h1 id="profile-title">Profile</h1>
                            <p role="status">No user is currently signed in.</p>
                        </div>
                    )}
                </article>
            </section>
        </StudentLayout>
    );
}

export default Profile;
