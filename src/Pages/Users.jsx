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
import { useNavigate } from 'react-router-dom';
import UserList from '../Components/UserList';
import StudentLayout from '../Components/StudentLayout';
import { apiFetch } from '../api';
import './Home.css';

const Users = () => {
    const navigate = useNavigate();

    const startConversation = async (user) => {
        const recipientUid = user.uid ?? user.id ?? user.userId ?? user._id;
        if (!recipientUid || user.isMock) {
            throw new Error('This sample profile cannot start a conversation.');
        }

        const response = await apiFetch('/api/conversations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ recipientUid }),
        });
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data?.error || 'Unable to start a conversation.');
        }
        if (typeof data?.id !== 'string' || !data.id) {
            throw new Error('The server returned an invalid conversation.');
        }

        const username = user.displayName || user.username || user.name || user.email || 'User';
        navigate(`/messages/${encodeURIComponent(data.id)}`, {
            state: { otherUser: { userId: recipientUid, username } },
        });
    };

    return (
        <StudentLayout>
            <section className="people-content" aria-labelledby="people-title">
                <p className="jobs-eyebrow">COMMUNITY</p>
                <h1 id="people-title">People</h1>
                <p>Find other TrackIntern users by name or email.</p>
                <UserList onMessageUser={startConversation} />
            </section>
        </StudentLayout>
    );
};

export default Users;