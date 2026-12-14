import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./SiteHeader.css";

const navigation = [
    { id: "internships", label: "Internships", to: "/Home" },
    { id: "people", label: "People", to: "/users" },
    { id: "attendance", label: "Attendance", to: "/attendance" },
];

export default function SiteHeader({ active }) {
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [error, setError] = useState("");
    const navigate = useNavigate();

    const handleLogout = async () => {
        setIsLoggingOut(true);
        setError("");

        try {
            const response = await fetch("/api/auth/logout", {
                method: "POST",
                credentials: "same-origin",
            });
            if (!response.ok) {
                let data = {};
                try {
                    data = await response.json();
                } catch {
                    data = {};
                }
                throw new Error(data?.error || "Unable to log out. Please try again.");
            }

            localStorage.removeItem("user");
            localStorage.removeItem("selectedCourse");
            navigate("/", { replace: true });
        } catch (logoutError) {
            setError(
                logoutError instanceof TypeError
                    ? "The server is unavailable. Try again when you are connected."
                    : logoutError.message || "Unable to log out. Please try again."
            );
        } finally {
            setIsLoggingOut(false);
        }
    };

    return (
        <header className="site-header">
            <Link className="site-header__brand" to="/Home" aria-label="TrackIntern home">
                <span className="site-header__mark" aria-hidden="true">T</span>
                <span>TrackIntern</span>
            </Link>
            <nav className="site-header__nav" aria-label="Main navigation">
                {navigation.map((item) => (
                    <Link
                        key={item.id}
                        to={item.to}
                        aria-current={active === item.id ? "page" : undefined}
                    >
                        {item.label}
                    </Link>
                ))}
            </nav>
            <div className="site-header__actions">
                <button
                    className="site-header__logout"
                    type="button"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                >
                    {isLoggingOut ? "Logging out..." : "Log out"}
                </button>
                {error && <span className="site-header__error" role="alert">{error}</span>}
            </div>
        </header>
    );
}
