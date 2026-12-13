import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Login = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');
        setIsSubmitting(true);

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: username.trim(), password }),
            });
            const contentType = response.headers.get('content-type') || '';
            let data = {};
            if (contentType.includes('application/json')) {
                data = await response.json();
            } else {
                await response.text();
                throw new Error('The server is unavailable. Start the TrackIntern backend and try again.');
            }

            if (!response.ok) {
                throw new Error(data?.error || 'Unable to log in. Please try again.');
            }

            localStorage.setItem('user', JSON.stringify({
                uid: data.uid,
                username: data.username,
                displayName: data.displayName,
                role: data.role,
            }));
            setUsername('');
            setPassword('');
            navigate(data.role === 'admin' ? '/admin' : '/home?recommend=1');
        } catch (loginError) {
            setError(loginError.message || 'Unable to log in. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className='ngilo-user'>
            <div className='user-login'>
                <h2>Log In</h2>
                <form onSubmit={handleLogin} autoComplete="off">
                    <label>Username</label>
                    <input
                        placeholder='Username'
                        type="text"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                    />

                    <label>Password</label>
                    <input
                        placeholder='password'
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />

                    <button className='user-btn' type="submit" disabled={isSubmitting}>
                        {isSubmitting ? 'Logging in...' : 'Log In'}
                    </button>
                </form>
                {error && <p role="alert">{error}</p>}

                <button className='back'
                    onClick={() => navigate("/SignUp")}>Dont have an account yet?<br></br> Sign up here!!!</button>
            </div>
        </div>
    );
};

export default Login;