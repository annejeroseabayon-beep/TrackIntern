import { useState } from "react";
import { Link } from "react-router-dom";
import "./SignUp.css";

const SignUp = () => {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSignup = async (event) => {
        event.preventDefault();
        setError("");
        setSuccess("");
        setIsSubmitting(true);

        try {
            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username: username.trim(), password }),
            });
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data?.error || "Unable to create your account.");
            }

            setSuccess(`Your account @${data.username} is ready. You can now log in.`);
            setUsername("");
            setPassword("");
        } catch (signupError) {
            setError(signupError.message || "Unable to create your account.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className="signup-page">
            <header className="signup-header">
                <Link className="signup-brand" to="/Home" aria-label="TrackIntern home">
                    <span className="signup-brand-mark" aria-hidden="true">T</span>
                    <span>TrackIntern</span>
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
                <p>Already a member? <Link to="/">Log in</Link></p>
            </header>

            <div className="signup-layout">
                <section className="signup-intro" aria-labelledby="signup-welcome">
                    <p className="signup-eyebrow">YOUR NEXT STEP STARTS HERE</p>
                    <h1 id="signup-welcome">Make your future<br />work for you.</h1>
                    <p className="signup-intro-copy">
                        Create your TrackIntern account to explore opportunities,
                        connect with people, and keep your internship journey organized.
                    </p>
                    <div className="signup-benefits" aria-label="TrackIntern benefits">
                        <div><span aria-hidden="true">01</span><p>Explore opportunities in your field</p></div>
                        <div><span aria-hidden="true">02</span><p>Connect with the TrackIntern community</p></div>
                        <div><span aria-hidden="true">03</span><p>Keep your progress in one place</p></div>
                    </div>
                    <div className="signup-decoration" aria-hidden="true">
                        <span /><span /><span />
                    </div>
                </section>

                <section className="signup-card" aria-labelledby="signup-title">
                    <div className="signup-card-heading">
                        <div className="signup-avatar" aria-hidden="true">
                            <svg viewBox="0 0 48 48" focusable="false">
                                <circle cx="24" cy="17" r="7" />
                                <path d="M10 39c0-7.7 6.3-13 14-13s14 5.3 14 13" />
                            </svg>
                            <span>+</span>
                        </div>
                        <div>
                            <h2 id="signup-title">Create your account</h2>
                            <p className="signup-subtitle">It only takes a minute to get started.</p>
                        </div>
                    </div>

                    <form onSubmit={handleSignup} autoComplete="on">
                        <label htmlFor="signup-username">Username</label>
                        <input
                            id="signup-username"
                            type="text"
                            autoComplete="username"
                            placeholder="Choose a username"
                            value={username}
                            onChange={(event) => setUsername(event.target.value)}
                            minLength={3}
                            maxLength={30}
                            pattern="[A-Za-z0-9][A-Za-z0-9._-]{1,28}[A-Za-z0-9]"
                            aria-describedby="signup-username-hint"
                            required
                        />
                        <p className="signup-field-hint" id="signup-username-hint">
                            3–30 characters: letters, numbers, dots, underscores, or hyphens.
                        </p>

                        <label htmlFor="signup-password">Password</label>
                        <input
                            id="signup-password"
                            type="password"
                            autoComplete="new-password"
                            placeholder="At least 8 characters"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            minLength={8}
                            required
                        />

                        {error && <p className="signup-message signup-error" role="alert">{error}</p>}
                        {success && <p className="signup-message signup-success" role="status">{success}</p>}

                        <button className="signup-submit" type="submit" disabled={isSubmitting}>
                            {isSubmitting ? "Creating account..." : "Create account"}
                        </button>
                    </form>

                    <p className="signup-login-prompt">
                        Already have an account? <Link to="/">Log in</Link>
                    </p>
                </section>
            </div>
            <footer className="signup-footer">TrackIntern <span>·</span> Take the next step in your career</footer>
        </main>
    );
};

export default SignUp;
