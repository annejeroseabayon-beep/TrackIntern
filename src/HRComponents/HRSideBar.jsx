
import React from "react";

function HRSidebar({ activePage, setActivePage }) {

  const menuItems = [
    "Dashboard",
    "Applications",
    "Attendance",
    "Profile"
  ];

  return (
    <aside className="hr-sidebar">
      <h3>HR MENU</h3>
      <nav aria-label="HR navigation">
        {menuItems.map((item) => (
          <button
            key={item}
            type="button"
            className={activePage === item ? "active" : ""}
            aria-current={activePage === item ? "page" : undefined}
            onClick={() => setActivePage(item)}
          >
            {item}
          </button>
        ))}
      </nav>
    </aside>
  );
}

export default HRSidebar;
