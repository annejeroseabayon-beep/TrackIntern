import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './Login.css';

const Login = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const navigate = useNavigate();

    const handleLogin = async (event) => {
        event.preventDefault();
        setError('');
        setIsSubmitting(true);

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: username.trim(), password }),
            });
            const responseText = await response.text();
            let data;
            try {
                data = responseText ? JSON.parse(responseText) : {};
            } catch {
                if (!response.ok) {
                    throw new Error(
                        'The login service is unavailable. Start the backend with "npm run start:backend" and try again.'
                    );
                }
                throw new Error('The server returned an invalid response. Please try again.');
            }

            if (!response.ok) {
                throw new Error(data?.error || 'Unable to log in. Please try again.');
            }

            localStorage.setItem('user', JSON.stringify({
                uid: data.uid,
                username: data.username,
                email: data.email,
                displayName: data.displayName,
                role: data.role,
            }));
            setUsername('');
            setPassword('');
            if (data.role === 'admin') {
                const hrUrl = new URL('/', window.location.href);
                hrUrl.port = process.env.REACT_APP_HR_PORT || '3002';
                window.location.assign(hrUrl.href);
            } else {
                navigate('/landing');
            }
        } catch (loginError) {
            setError(
                loginError instanceof TypeError
                    ? 'The login service is unavailable. Start the backend with "npm run start:backend" and try again.'
                    : loginError.message || 'Unable to log in. Please try again.'
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className="login-page">
            <header className="login-header">
                <Link className="login-brand" to="/Home" aria-label="TrackIntern home">
                    <span className="login-brand-mark" aria-hidden="true">T</span>
                    <span>TrackIntern</span>
                </Link>
                <p>New to TrackIntern? <Link to="/SignUp">Create an account</Link></p>
            </header>

            <div className="login-layout">
                <section className="login-intro" aria-labelledby="login-welcome">
                    <p className="login-eyebrow">WELCOME BACK</p>
                    <h1 id="login-welcome">
                        Your next opportunity<br />is waiting.
                    </h1>
                    <p className="login-intro-copy">
                        Sign in to pick up where you left off and keep moving toward the career you want.
                    </p>
                    <div className="login-highlights" aria-label="TrackIntern features">
                        <span><b aria-hidden="true">✓</b> Find opportunities</span>
                        <span><b aria-hidden="true">✓</b> Connect with people</span>
                        <span><b aria-hidden="true">✓</b> Track your progress</span>
                    </div>
                </section>

                <section className="login-card" aria-labelledby="login-title">
                    <div className="login-card-heading">
                        <div className="login-avatar" aria-hidden="true">
                            <svg viewBox="0 0 48 48" focusable="false">
                                <circle cx="24" cy="17" r="7" />
                                <path d="M10 39c0-7.7 6.3-13 14-13s14 5.3 14 13" />
                            </svg>
                        </div>
                        <div>
                            <h2 id="login-title">Log in</h2>
                            <p>Enter your account details to continue.</p>
                        </div>
                    </div>

                    <form onSubmit={handleLogin} autoComplete="on">
                        <label htmlFor="login-username">Username</label>
                        <input
                            id="login-username"
                            placeholder="Your username"
                            type="text"
                            autoComplete="username"
                            value={username}
                            onChange={(event) => setUsername(event.target.value)}
                            required
                        />

                        <label htmlFor="login-password">Password</label>
                        <input
                            id="login-password"
                            placeholder="Your password"
                            type="password"
                            autoComplete="current-password"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            required
                        />

                        {error && <p className="login-error" role="alert">{error}</p>}

                        <button className="login-submit" type="submit" disabled={isSubmitting}>
                            {isSubmitting ? 'Logging in...' : 'Log In'}
                        </button>
                    </form>

                    <p className="login-signup-prompt">
                        Don’t have an account? <Link to="/SignUp">Sign up</Link>
                    </p>
                </section>
            </div>

            <footer className="login-footer">
                TrackIntern <span>·</span> Take the next step in your career
            </footer>
        </main>
    );
};

export default Login;
