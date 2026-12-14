
import React from "react";
import { useSearchParams } from "react-router-dom";

import HRNavbar from "../HRComponents/HRNavBar";
import HRSidebar from "../HRComponents/HRSideBar";

import HRDashboardPage from "./HRDashboardPage";
import HRApplicantsPage from "./HRApplicantsPage";
import HRAttendancePage from "./HRAttendancePage";
import HRProfilePage from "./HRProfilePage";

import "./HRWall.css";

function HRWall({ onLogout }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get("view");
  const validPages = ["Dashboard", "Applications", "Attendance", "Profile"];
  const activePage = validPages.find((page) => page.toLowerCase() === view) || "Dashboard";
  const setActivePage = (page) => {
    setSearchParams(page === "Dashboard" ? {} : { view: page.toLowerCase() });
  };

  return (
    <div className="hr-wall">

      <HRNavbar onLogout={onLogout} />

      <div className="hr-layout">

        <HRSidebar
          activePage={activePage}
          setActivePage={setActivePage}
        />

        <div className="hr-content">

          {activePage === "Dashboard" && <HRDashboardPage />}

          {activePage === "Applications" && <HRApplicantsPage />}

          {activePage === "Attendance" && <HRAttendancePage />}

          {activePage === "Profile" && <HRProfilePage />}

        </div>

      </div>

    </div>
  );
}

export default HRWall;
