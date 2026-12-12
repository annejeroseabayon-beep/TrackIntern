
import React, { useState } from "react";

import HRNavbar from "../../components/HR/HRNavbar";
import HRSidebar from "../../components/HR/HRSidebar";

import HRDashboardPage from "./HRDashboardPage";
import HRApplicantsPage from "./HRApplicantsPage";
import HRAttendancePage from "./HRAttendancePage";
import HRProfilePage from "./HRProfilePage";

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

          {activePage === "Dashboard" && <HRDashboardPage />}

          {activePage === "Applicants" && <HRApplicantsPage />}

          {activePage === "Attendance" && <HRAttendancePage />}

          {activePage === "Profile" && <HRProfilePage />}

        </div>

      </div>

    </div>
  );
}

export default HRWall;
