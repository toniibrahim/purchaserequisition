import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

// TODO: Import actual components once created
// import Dashboard from './pages/Dashboard';
// import CreatePR from './pages/CreatePR';
// import Inbox from './pages/Inbox';
// import Login from './pages/Login';

const theme = createTheme({
  palette: {
    primary: {
      main: '#0066cc',
    },
    secondary: {
      main: '#00aa00',
    },
  },
  typography: {
    fontFamily: 'Arial, sans-serif',
  },
});

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Router>
        <div className="App">
          <Routes>
            {/* Placeholder routes - implement actual components */}
            <Route path="/" element={<div style={{ padding: '20px' }}>
              <h1>Purchase Requisition System</h1>
              <p>Welcome to the Purchase Requisition System with SAP B1 Integration</p>
              <h2>Features:</h2>
              <ul>
                <li>Multi-level approval workflows</li>
                <li>Budget control and tracking</li>
                <li>SAP Business One integration</li>
                <li>Email notifications</li>
                <li>Real-time budget checking</li>
              </ul>
              <p><strong>Status:</strong> Backend API is ready. Frontend components need to be implemented.</p>
              <p><strong>API URL:</strong> http://localhost:3000/api</p>
            </div>} />
            {/* Add more routes here */}
            {/* <Route path="/login" element={<Login />} /> */}
            {/* <Route path="/dashboard" element={<Dashboard />} /> */}
            {/* <Route path="/create-pr" element={<CreatePR />} /> */}
            {/* <Route path="/inbox" element={<Inbox />} /> */}
          </Routes>
        </div>
      </Router>
    </ThemeProvider>
  );
}

export default App;
