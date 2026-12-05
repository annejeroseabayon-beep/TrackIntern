import { useState } from "react";
import axios from "axios";  
import { Link } from "react-router-dom";

const Register = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const handleSignup = async (e) => {
        e.preventDefault();
        try {
             const response = await axios.post('/api/auth/register', { email, password });
             setEmail('');
             setPassword('');
             alert('Signup successful! Your ID: ' + response.data.uid);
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
                    <label>Email</label>
                    <input type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                    <label>Password</label>
                    <input type="password" autoComplete="new-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                    <button className='user-btn' type="submit">Sign Up</button>
                </form>
                <Link to={"/"}> 
                <button className="log"> Already have an account?<br></br> back to Log In</button>
                </Link>

            </div>
        </div>
    </div>
  );
};

export default Register;