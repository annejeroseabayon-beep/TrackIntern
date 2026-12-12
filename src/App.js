import React from "react"
import './App.css';
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import Home from './Pages/Home'
import SignUp from './Pages/SignUp'
import Login from './Pages/Login'
import Attendance from './Components/Attendance'
import Users from './Pages/Users'
import Inbox from './Pages/Inbox'
import Profile from './Pages/Profile'

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/Home" element={<Home />} />
        <Route path="/SignUp" element={<SignUp />} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/users" element={<Users />} />
        <Route path="/inbox" element={<Inbox />} />
        <Route path="/" element={<Login />} />
      </Routes>
    </Router>
  );
}
export default App;
