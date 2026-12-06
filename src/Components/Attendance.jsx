import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import './Attendance.css';

const getStoredUser = () => {
    try {
        return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
        return null;
    }
};

const Attendance = () => {
    const [user] = useState(getStoredUser);
    const [attendance, setAttendance] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        let isMounted = true;

        const loadAttendance = async () => {
            if (!user?.idToken) {
                setIsLoading(false);
                return;
            }

            try {
                const response = await fetch('/api/attendance/today', {
                    headers: { Authorization: `Bearer ${user.idToken}` },
                });
                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data?.error || 'Unable to load attendance.');
                }

                if (isMounted) {
                    setAttendance(data.checkedIn ? data : null);
                }
            } catch (loadError) {
                if (isMounted) {
                    setError(loadError.message || 'Unable to load attendance.');
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        };

        loadAttendance();
        return () => {
            isMounted = false;
        };
    }, [user]);

    const handleCheckIn = async () => {
        setIsSubmitting(true);
        setError('');

        try {
            const response = await fetch('/api/attendance/check-in', {
                method: 'POST',
                headers: { Authorization: `Bearer ${user.idToken}` },
            });
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data?.error || 'Unable to register attendance.');
            }

            setAttendance(data);
        } catch (checkInError) {
            setError(checkInError.message || 'Unable to register attendance.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className="attendance-page">
            <header className="attendance-header">
                <Link className="attendance-brand" to="/Home">
                    <span className="attendance-brand__mark" aria-hidden="true">T</span>
                    <span>TrackIntern</span>
                </Link>
                <nav aria-label="Main navigation">
                    <Link to="/Home">Internships</Link>
                    <Link to="/users">People</Link>
                    <Link to="/attendance" aria-current="page">Attendance</Link>
                </nav>
            </header>

            <section className="attendance-content" aria-labelledby="attendance-title">
                <p className="attendance-eyebrow">DAILY CHECK-IN</p>
                <h1 id="attendance-title">Attendance</h1>
                <p className="attendance-description">
                    Confirm that you have opened TrackIntern today.
                </p>

                {!user?.idToken ? (
                    <div className="attendance-card">
                        <p>Log in to register your attendance.</p>
                        <Link className="attendance-login" to="/">Go to log in</Link>
                    </div>
                ) : (
                    <div className="attendance-card">
                        <p className="attendance-user">{user.email}</p>
                        {isLoading ? (
                            <p role="status">Checking today&apos;s attendance...</p>
                        ) : attendance ? (
                            <div className="attendance-confirmation" role="status">
                                <span className="attendance-check" aria-hidden="true">✓</span>
                                <h2>You&apos;re checked in</h2>
                                <p>
                                    Attendance registered for <time dateTime={attendance.date}>{attendance.date}</time> (UTC)
                                    {attendance.checkedInAt && (
                                        <> at {new Date(attendance.checkedInAt).toLocaleTimeString()}</>
                                    )}.
                                </p>
                            </div>
                        ) : (
                            <>
                                <p>Your attendance has not been registered today.</p>
                                <button
                                    className="attendance-button"
                                    type="button"
                                    onClick={handleCheckIn}
                                    disabled={isSubmitting}
                                >
                                    {isSubmitting ? 'Registering...' : 'Register attendance'}
                                </button>
                            </>
                        )}
                        {error && <p className="attendance-error" role="alert">{error}</p>}
                    </div>
                )}
            </section>
        </main>
    );
};

export default Attendance;
