import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import HRApp from './HRApp';
import AdminApp from './AdminApp';

const root = ReactDOM.createRoot(document.getElementById('root'));
const isAdminPortal = window.location.port === (process.env.REACT_APP_ADMIN_PORT || process.env.REACT_APP_HR_PORT || '3002');
const isHRPortal = !isAdminPortal && window.location.port === '3002';
root.render(
  <React.StrictMode>
    {isAdminPortal ? <AdminApp /> : (isHRPortal ? <HRApp /> : <App />)}
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals

