import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import Messaging from '../UserComponents/Messaging';
import StudentLayout from '../UserComponents/StudentLayout';
import { apiFetch } from '../api';
import './Home.css';

function getStoredUser() {
    try {
        return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
        return null;
    }
}

function MessagePage() {
    const { conversationId } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const [user] = useState(getStoredUser);
    const [otherUser, setOtherUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let isMounted = true;

        async function loadConversation() {
            if (!user?.uid) {
                setError('Log in to view this conversation.');
                setLoading(false);
                return;
            }

            try {
                const response = await apiFetch('/api/conversations');
                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data?.error || 'Unable to load this conversation.');
                }
                if (!Array.isArray(data.conversations)) {
                    throw new Error('The server returned an invalid conversation list.');
                }

                const conversation = data.conversations.find(
                    (item) => String(item.id) === String(conversationId)
                );
                if (!conversation || !Array.isArray(conversation.participants)) {
                    throw new Error('Conversation not found.');
                }

                const recipientUid = conversation.participants.find(
                    (participantId) => String(participantId) !== String(user.uid)
                );
                if (!recipientUid) {
                    throw new Error('The conversation does not have another participant.');
                }

                const routeUser = location.state?.otherUser;
                const username =
                    routeUser && String(routeUser.userId) === String(recipientUid)
                        ? routeUser.username
                        : String(recipientUid);

                if (isMounted) {
                    setOtherUser({ userId: recipientUid, username });
                    setError('');
                }
            } catch (loadError) {
                if (isMounted) {
                    setError(loadError.message || 'Unable to load this conversation.');
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        }

        loadConversation();
        return () => {
            isMounted = false;
        };
    }, [conversationId, location.state, user]);

    return (
        <StudentLayout>
            {loading ? (
                <section className="messages-content">
                    <p role="status">Loading conversation...</p>
                </section>
            ) : error ? (
                <section className="messages-content">
                    <p role="alert">{error}</p>
                    <Link className="messages-back" to="/inbox">Back to Inbox</Link>
                </section>
            ) : (
                <Messaging
                    conversationId={conversationId}
                    currentUserId={user.uid}
                    otherUser={otherUser}
                    onBack={() => navigate('/inbox')}
                />
            )}
        </StudentLayout>
    );
}

export default MessagePage;
