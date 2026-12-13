import React from "react";
import { useNavigate } from "react-router-dom";

function LogoutButton({ className = "" }) {
    const navigate = useNavigate();

    const handleLogout = async () => {
        try {
            await fetch("/api/auth/logout", {
                method: "POST",
                credentials: "same-origin",
            });
        } finally {
            localStorage.removeItem("user");
            localStorage.removeItem("selectedCourse");
            navigate("/", { replace: true });
        }
    };

    return (
        <button
            type="button"
            className={className}
            onClick={handleLogout}
        >
            Log out
        </button>
    );
}

export default LogoutButton;
