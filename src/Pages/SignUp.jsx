import { useState } from "react";
import axios from "axios";  
import { Link } from "react-router-dom";

const Register = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');

    const handleSignup = async (e) => {
        e.preventDefault();
        try {
             const response = await axios.post('/api/auth/register', { username, password });
             setUsername('');
             setPassword('');
             alert('Signup successful! Your username is ' + response.data.username);
        } catch (error) {
            const message = error.response?.data?.error || error.message || 'Please try again.';
            alert('Signup Failed: ' + message);
        }
    };
  return (
    <div>
        <div className="ngilo-user">
            <div className="user-login">
                <h2>Sign Up</h2>
                <form onSubmit={handleSignup} autoComplete="off">
                    <label>Username</label>
                    <input type="text" autoComplete="username" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} minLength={3} maxLength={30} pattern="[A-Za-z0-9][A-Za-z0-9._-]{1,28}[A-Za-z0-9]" required />
                    <label>Password</label>
                    <input type="password" autoComplete="new-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
                    <button className='user-btn' type="submit">Sign Up</button>
                </form>
                <Link to={"/login"}> 
                <button className="log"> Already have an account?<br></br> back to Log In</button>
                </Link>

            </div>
        </div>
    </div>
  );
};

export default Register;