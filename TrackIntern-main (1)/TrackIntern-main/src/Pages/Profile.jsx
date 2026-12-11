import React from 'react';
import './Profile.css';

const formatDate = (value) => {
    if (!value) return 'Not available';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Not available' : date.toLocaleDateString();
};

const Profile = ({ user }) => {
    const name = user.displayName || user.username || 'TrackIntern user';

    return (
        <section className="profile-card" aria-labelledby="profile-title">
            <div className="profile-card__header">
                <span className="profile-card__avatar" aria-hidden="true">
                    {name.charAt(0).toUpperCase()}
                </span>
                <div>
                    <p className="profile-card__eyebrow">USER PROFILE</p>
                    <h2 id="profile-title">{name}</h2>
                    <p className="profile-card__username">@{user.username || 'username unavailable'}</p>
                </div>
            </div>

            <dl className="profile-card__details">
                <div>
                    <dt>Display name</dt>
                    <dd>{user.displayName || 'Not set'}</dd>
                </div>
                <div>
                    <dt>Username</dt>
                    <dd>{user.username || 'Not available'}</dd>
                </div>
                <div>
                    <dt>Account type</dt>
                    <dd>{user.role || 'User'}</dd>
                </div>
                <div>
                    <dt>Joined</dt>
                    <dd>{formatDate(user.createdAt)}</dd>
                </div>
                <div>
                    <dt>Last profile update</dt>
                    <dd>{formatDate(user.updatedAt)}</dd>
                </div>
            </dl>
        </section>
    );
};

export default Profile;
