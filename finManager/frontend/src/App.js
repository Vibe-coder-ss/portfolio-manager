import React from "react";
import {
    BrowserRouter as Router,
    Routes,
    Route,
    Navigate,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import PrivateRoute from "./components/PrivateRoute";
import AdminRoute from "./components/AdminRoute";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import AddInvestment from "./pages/AddInvestment";
import AdminPanel from "./pages/AdminPanel";
import "./App.css";

// Component to handle default redirect based on user role
const DefaultRedirect = () => {
    const { user } = useAuth();

    if (!user) {
        return <Navigate to="/login" />;
    }

    // Redirect based on user role
    return <Navigate to={user.is_admin ? "/admin" : "/dashboard"} />;
};

// Component to handle login redirect based on user role
const LoginRedirect = () => {
    const { user } = useAuth();

    if (!user) {
        return <Login />;
    }

    // Redirect based on user role after login
    return <Navigate to={user.is_admin ? "/admin" : "/dashboard"} />;
};

// Component to handle signup redirect based on user role
const SignupRedirect = () => {
    const { user } = useAuth();

    if (!user) {
        return <Signup />;
    }

    // Redirect based on user role after signup
    return <Navigate to={user.is_admin ? "/admin" : "/dashboard"} />;
};

const AppRoutes = () => {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <div className="loading-container">
                <div className="loading-spinner"></div>
                <p>Loading...</p>
            </div>
        );
    }

    return (
        <>
            {user && <Navbar />}
            <main className={user ? "main-content" : ""}>
                <Routes>
                    <Route path="/login" element={<LoginRedirect />} />
                    <Route path="/signup" element={<SignupRedirect />} />
                    {/* User-only routes */}
                    <Route
                        path="/dashboard"
                        element={
                            <PrivateRoute>
                                <Dashboard />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/add-investment"
                        element={
                            <PrivateRoute>
                                <AddInvestment />
                            </PrivateRoute>
                        }
                    />
                    {/* Admin-only routes */}
                    <Route
                        path="/admin"
                        element={
                            <AdminRoute>
                                <AdminPanel />
                            </AdminRoute>
                        }
                    />
                    {/* Default route - redirect based on role */}
                    <Route path="/" element={<DefaultRedirect />} />
                    {/* Catch all - redirect to appropriate home */}
                    <Route path="*" element={<DefaultRedirect />} />
                </Routes>
            </main>
        </>
    );
};

function App() {
    return (
        <AuthProvider>
            <Router>
                <div className="app">
                    <AppRoutes />
                </div>
            </Router>
        </AuthProvider>
    );
}

export default App;
