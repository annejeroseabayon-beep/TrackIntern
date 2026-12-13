import React from "react"
import './App.css';
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import Home from './Pages/Home'
import SignUp from './Pages/SignUp'
import Login from './Pages/Login'
import Attendance from './Components/Attendance'
import Users from './Pages/Users'
import Inbox from './Pages/Inbox'
import CourseLanding from './Pages/CourseLanding'
import HRWall from './Pages/HRWall'
import Profile from './Pages/Profile'
import MessagePage from './Pages/MessagePage'

function SelectedCourseRoute({ children }) {
  const hasSelectedCourse = Boolean(localStorage.getItem("selectedCourse"));
  if (!hasSelectedCourse) {
    return <CourseLanding />;
  }
  return children;
}

function App() {
  const storedUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  })();

  return (
    <Router>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />
        <Route path="/landing" element={<CourseLanding />} />
        <Route
          path="/hr"
          element={storedUser?.role === "admin" ? <HRWall /> : <Login />}
        />
        <Route path="/Home" element={<SelectedCourseRoute><Home /></SelectedCourseRoute>} />
        <Route path="/profile" element={<SelectedCourseRoute><Profile /></SelectedCourseRoute>} />
        <Route path="/SignUp" element={<SignUp />} />
        <Route path="/attendance" element={<SelectedCourseRoute><Attendance /></SelectedCourseRoute>} />
        <Route path="/users" element={<SelectedCourseRoute><Users /></SelectedCourseRoute>} />
        <Route path="/inbox" element={<SelectedCourseRoute><Inbox /></SelectedCourseRoute>} />
        <Route path="/messages/:conversationId" element={<SelectedCourseRoute><MessagePage /></SelectedCourseRoute>} />
      </Routes>
    </Router>
  );
}
export default App;
