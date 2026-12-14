import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../api';
import './UserList.css';

const USERS_API_URL = '/api/users?limit=100';

const SAMPLE_USERS = [
    { uid: 'sample-amara', displayName: 'Amara Santos', username: 'amarasantos', isOnline: true, isMock: true },
    { uid: 'sample-eli', displayName: 'Eli Navarro', username: 'elinavarro', isOnline: false, isMock: true },
    { uid: 'sample-mika', displayName: 'Mika Reyes', username: 'mikareyes', isOnline: true, isMock: true },
    { uid: 'sample-noah', displayName: 'Noah Cruz', username: 'noahcruz', isOnline: false, isMock: true },
];

const getUserId = (user) => user?.uid ?? user?.id ?? user?.userId ?? user?._id;

const getStoredUser = () => {
    try {
        return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
        return null;
    }
};

const UserList = ({ onMessageUser, onSelectUser, selectedUserId }) => {
    const [currentUser] = useState(getStoredUser);
    const authUserId = currentUser?.uid;
    const [users, setUsers] = useState([]);
    const [isShowingSampleUsers, setIsShowingSampleUsers] = useState(false);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [messageError, setMessageError] = useState('');
    const [messagingUserId, setMessagingUserId] = useState(null);
    const [activeUserId, setActiveUserId] = useState(selectedUserId ?? null);

    useEffect(() => {
        let isMounted = true;

        const loadUsers = async () => {
            if (!authUserId) {
                if (isMounted) {
                    setError('Log in to view people.');
                    setLoading(false);
                }
                return;
            }

            try {
                const response = await apiFetch(USERS_API_URL);
                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        typeof data === 'string'
                            ? data
                            : data?.error || data?.message || 'Unable to load users.'
                    );
                }

                const fetchedUsers = Array.isArray(data) ? data : data?.users;
                if (!Array.isArray(fetchedUsers)) {
                    throw new Error('The server returned an invalid user list.');
                }

                if (isMounted) {
                    setUsers(fetchedUsers.length > 0 ? fetchedUsers : SAMPLE_USERS);
                    setIsShowingSampleUsers(fetchedUsers.length === 0);
                    setError('');
                }
            } catch (loadError) {
                if (isMounted) {
                    setError(loadError.message || 'Unable to load users.');
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        loadUsers();
        return () => {
            isMounted = false;
        };
    }, [authUserId]);

    useEffect(() => {
        setActiveUserId(selectedUserId ?? null);
    }, [selectedUserId]);

    const visibleUsers = useMemo(() => {
        const currentUserId = getUserId(currentUser);
        const currentEmail = currentUser?.email?.toLowerCase();
        const normalizedSearch = search.trim().toLowerCase();

        return users.filter((user) => {
            if (['admin', 'hr'].includes(String(user?.role || '').toLowerCase())) {
                return false;
            }

            const userId = getUserId(user);
            const email = (user?.email || '').toLowerCase();
            const name = (user?.displayName || user?.username || user?.name || user?.email || '').toLowerCase();
            const isCurrentUser =
                (currentUserId != null && userId != null && String(userId) === String(currentUserId)) ||
                (currentEmail && email === currentEmail);

            return !isCurrentUser && `${name} ${email}`.includes(normalizedSearch);
        });
    }, [currentUser, search, users]);

    const handleSelectUser = async (user) => {
        const userId = getUserId(user) ?? user.email;

        if (onMessageUser) {
            setMessageError('');
            setMessagingUserId(String(userId));
            try {
                await onMessageUser(user);
            } catch (messageStartError) {
                setMessageError(messageStartError.message || 'Unable to start a conversation.');
            } finally {
                setMessagingUserId(null);
            }
            return;
        }

        setActiveUserId(userId);
        if (onSelectUser) {
            onSelectUser(user);
        }
    };

    return (
        <section className="user-list" aria-labelledby="user-list-title">
            <header className="user-list__header">
                <h2 id="user-list-title">People</h2>
                <span className="user-list__count" aria-label={`${visibleUsers.length} people`}>
                    {visibleUsers.length}
                </span>
            </header>

            <label className="user-list__search-label" htmlFor="user-list-search">
                Find people
            </label>
            <input
                id="user-list-search"
                className="user-list__search"
                type="search"
                placeholder="Search by name or username"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
            />

            {loading && <p className="user-list__message" role="status">Loading users...</p>}
            {!loading && error && <p className="user-list__message user-list__error" role="alert">{error}</p>}
            {!loading && !error && isShowingSampleUsers && (
                <p className="user-list__demo-note" role="status">
                    Showing sample profiles. Sample profiles cannot be messaged.
                </p>
            )}
            {messageError && <p className="user-list__message user-list__error" role="alert">{messageError}</p>}
            {!loading && !error && visibleUsers.length === 0 && (
                <p className="user-list__message">
                    {search ? 'No users match your search.' : 'No other users are available yet.'}
                </p>
            )}

            {!loading && !error && visibleUsers.length > 0 && (
                <ul className="user-list__items">
                    {visibleUsers.map((user, index) => {
                        const userId = getUserId(user) ?? user.email ?? index;
                        const username = user.displayName || user.username || user.name || user.email || 'Unknown user';
                        const isOnline = user.isOnline ?? user.online;
                        const isMockUser = user.isMock === true;
                        const isMessaging = String(messagingUserId) === String(userId);

                        return (
                            <li key={userId}>
                                <button
                                    className={`user-list__item${String(activeUserId) === String(userId) ? ' user-list__item--selected' : ''}`}
                                    type="button"
                                    onClick={() => handleSelectUser(user)}
                                    disabled={isMockUser || Boolean(messagingUserId)}
                                    aria-label={isMockUser ? `${username}, sample profile` : `Message ${username}`}
                                    aria-pressed={!onMessageUser ? String(activeUserId) === String(userId) : undefined}
                                >
                                    <span className="user-list__avatar" aria-hidden="true">
                                        {username.charAt(0).toUpperCase()}
                                    </span>
                                    <span className="user-list__details">
                                        <span className="user-list__name">{username}</span>
                                        <span className="user-list__status">
                                            {isMockUser
                                                ? 'Sample profile'
                                                : isOnline === true
                                                    ? 'Online'
                                                    : isOnline === false
                                                        ? 'Offline'
                                                        : 'Start a conversation'}
                                        </span>
                                    </span>
                                    <span className="user-list__action" aria-hidden="true">
                                        {isMockUser ? 'Sample' : isMessaging ? 'Opening...' : 'Message'}
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
};

export default UserList;