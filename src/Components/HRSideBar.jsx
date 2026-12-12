
import React from "react";

function HRSidebar({ activePage, setActivePage }) {

  const menuItems = [
    "Dashboard",
    "Applicants",
    "Attendance",
    "Profile"
  ];

  return (
    <div className="hr-sidebar">

      <h3>HR MENU</h3>

      {menuItems.map((item) => (
        <button
          key={item}
          className={activePage === item ? "active" : ""}
          onClick={() => setActivePage(item)}
        >
          {item}
        </button>
      ))}

    </div>
  );
}

export default HRSidebar;
