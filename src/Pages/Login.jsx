import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Login = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const navigate = useNavigate();

    const handleLogin = (e) => {
        e.preventDefault();

        localStorage.setItem('user', JSON.stringify({ username: username.trim() }));
        setUsername('');
        setPassword('');
        navigate('/home');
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
                    autoComplete="off"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    />

                    <label>Password</label>
                    <input
                    placeholder='password'
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    />

                    <button className='user-btn' type="submit">Log In</button>
                </form>

                <button className='back'
                    onClick={() => navigate("/SignUp")}>Dont have an account yet?<br></br> Sign up here!!!</button>
            </div>
        </div>
    );
};

export default Login;