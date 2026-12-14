import React from "react"
import './App.css';
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import Home from './UserPages/Home'
import SignUp from './UserPages/SignUp'
import Login from './UserPages/Login'
import Attendance from './UserComponents/Attendance'
import Users from './UserPages/Users'
import Inbox from './UserPages/Inbox'
import CourseLanding from './UserPages/CourseLanding'
import Profile from './UserPages/Profile'
import MessagePage from './UserPages/MessagePage'

function SelectedCourseRoute({ children }) {
  const hasSelectedCourse = Boolean(localStorage.getItem("selectedCourse"));
  if (!hasSelectedCourse) {
    return <CourseLanding />;
  }
  return children;
}

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />
        <Route path="/landing" element={<CourseLanding />} />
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
