import React from 'react';
import UserList from '../Components/UserList';
import Messages from '../Components/Messaging';
import SiteHeader from '../Components/SiteHeader';
import './Home.css';

const Users = () => {
    const [selectedUser, setSelectedUser] = React.useState(null);

    return (
        <main className="jobs-page">
            <SiteHeader active="people" />

            <section className="people-content" aria-labelledby="people-title">
                <p className="jobs-eyebrow">COMMUNITY</p>
                <h1 id="people-title">People</h1>
                <p>Find other TrackIntern users by name or username.</p>
                <UserList onSelectUser={setSelectedUser} selectedUserId={selectedUser?.uid} />
                {selectedUser && (
                    <Messages otherUser={selectedUser} onBack={() => setSelectedUser(null)} />
                )}
            </section>
        </main>
    );
};

export default Users;