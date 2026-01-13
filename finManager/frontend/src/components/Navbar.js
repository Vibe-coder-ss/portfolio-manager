import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Navbar = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    return (
        <nav className="navbar">
            <div className="navbar-container">
                <NavLink
                    to={user?.is_admin ? "/admin" : "/"}
                    className="navbar-logo"
                >
                    <span className="logo-icon">💰</span>
                    FinManager
                </NavLink>

                {user && (
                    <div className="navbar-menu">
                        {user.is_admin ? (
                            // Admin - just show badge, already on admin page
                            <span className="admin-badge">⚙️ Admin Panel</span>
                        ) : (
                            // User Navigation
                            <>
                                <NavLink
                                    to="/dashboard"
                                    className={({ isActive }) =>
                                        `nav-link ${isActive ? "active" : ""}`
                                    }
                                >
                                    Dashboard
                                </NavLink>
                                <NavLink
                                    to="/add-investment"
                                    className={({ isActive }) =>
                                        `nav-link ${isActive ? "active" : ""}`
                                    }
                                >
                                    Add Investment
                                </NavLink>
                            </>
                        )}
                        <div className="nav-user">
                            <span className="user-name">{user.name}</span>
                            <button
                                onClick={handleLogout}
                                className="btn-logout"
                            >
                                Logout
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </nav>
    );
};

export default Navbar;
