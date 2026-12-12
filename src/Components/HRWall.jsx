
import React, { useState } from "react";

import HRNavbar from "../../components/HR/HRNavbar";
import HRSidebar from "../../components/HR/HRSidebar";
import HRDashboardCards from "../../components/HR/HRDashboardCards";
import HRApplicants from "../../components/HR/HRApplicants";
import HRAttendance from "../../components/HR/HRAttendance";
import HRProfile from "../../components/HR/HRProfile";

import "./HRWall.css";

function HRWall() {

  const [activePage, setActivePage] = useState("Dashboard");

  return (
    <div className="hr-wall">

      <HRNavbar />

      <div className="hr-layout">

        <HRSidebar
          activePage={activePage}
          setActivePage={setActivePage}
        />

        <div className="hr-content">

          {activePage === "Dashboard" && (
            <>
              <h2>Welcome to HR Dashboard!</h2>
              <HRDashboardCards />
            </>
          )}

          {activePage === "Applicants" && <HRApplicants />}

          {activePage === "Attendance" && <HRAttendance />}

          {activePage === "Profile" && <HRProfile />}

        </div>

      </div>

    </div>
  );
}

export default HRWall;
