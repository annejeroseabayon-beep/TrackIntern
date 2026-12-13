
import React from "react";
import LogoutButton from "./LogoutButton";

function HRNavbar() {
  return (
    <div className="hr-navbar">
      <h2>TrackINTern</h2>

      <div>
        <span>HR Account</span>
        <LogoutButton className="hr-logout" />
      </div>
    </div>
  );
}

export default HRNavbar;
