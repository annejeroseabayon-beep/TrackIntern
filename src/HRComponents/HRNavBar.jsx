
import React from "react";
import LogoutButton from "../UserComponents/LogoutButton";

function HRNavbar({ onLogout }) {
  return (
    <div className="hr-navbar">
      <h2>TrackINTern</h2>

      <div>
        <span>HR Account</span>
        <LogoutButton
          className="hr-logout"
          errorClassName="hr-logout-error"
          onLogout={onLogout}
        />
      </div>
    </div>
  );
}

export default HRNavbar;
