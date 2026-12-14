import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

function LogoutButton({ className = "", errorClassName = "jobs-sidebar__logout-error", onLogout }) {
    const navigate = useNavigate();
    const [error, setError] = useState("");
    const [isLoggingOut, setIsLoggingOut] = useState(false);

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
            if (onLogout) onLogout();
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
        <>
            <button
                type="button"
                className={className}
                onClick={handleLogout}
                disabled={isLoggingOut}
            >
                {isLoggingOut ? "Logging out..." : "Log out"}
            </button>
            {error && <span className={errorClassName} role="alert">{error}</span>}
        </>
    );
}

export default LogoutButton;
