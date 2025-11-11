import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { Snackbar, Alert } from '@mui/material';
import { store } from './store';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from './store';
import { hideSnackbar } from './store/slices/uiSlice';

// Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import MainLayout from './components/layout/MainLayout';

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

// Protected Route Component
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
};

// App Content (needs to be inside Provider to use Redux)
const AppContent: React.FC = () => {
  const dispatch = useDispatch();
  const { snackbar } = useSelector((state: RootState) => state.ui);

  const handleCloseSnackbar = () => {
    dispatch(hideSnackbar());
  };

  return (
    <>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <Dashboard />
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/create-pr"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div style={{ padding: '20px' }}>
                    <h2>Create Purchase Requisition</h2>
                    <p>PR Form will be implemented here</p>
                  </div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/inbox"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div style={{ padding: '20px' }}>
                    <h2>Approval Inbox</h2>
                    <p>Pending approvals will be shown here</p>
                  </div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/in-progress"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div style={{ padding: '20px' }}>
                    <h2>In Progress</h2>
                    <p>PRs in progress will be shown here</p>
                  </div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/completed"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div style={{ padding: '20px' }}>
                    <h2>Completed</h2>
                    <p>Completed PRs will be shown here</p>
                  </div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/budget"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div style={{ padding: '20px' }}>
                    <h2>Budget Management</h2>
                    <p>Budget overview and management will be shown here</p>
                  </div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div style={{ padding: '20px' }}>
                    <h2>Reports</h2>
                    <p>Advanced reporting and analytics will be shown here</p>
                  </div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/users"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div style={{ padding: '20px' }}>
                    <h2>User Management</h2>
                    <p>User management and role assignments will be shown here</p>
                  </div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<Navigate to="/dashboard" />} />
        </Routes>
      </Router>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  );
};

function App() {
  return (
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <AppContent />
      </ThemeProvider>
    </Provider>
  );
}

export default App;
