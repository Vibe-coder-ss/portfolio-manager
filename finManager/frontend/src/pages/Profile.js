import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { authAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";

const Profile = () => {
    const { user, refreshUser } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [activeTab, setActiveTab] = useState("profile"); // profile, password

    // Profile form state
    const [profileData, setProfileData] = useState({
        name: "",
        age: "",
        yearly_income: "",
        phone: "",
        avatar_color: "#4f46e5",
    });

    // Password form state
    const [passwordData, setPasswordData] = useState({
        current_password: "",
        new_password: "",
        confirm_password: "",
    });

    const avatarColors = [
        "#4f46e5", "#7c3aed", "#db2777", "#dc2626",
        "#ea580c", "#ca8a04", "#16a34a", "#0891b2",
        "#2563eb", "#4b5563"
    ];

    useEffect(() => {
        if (user) {
            setProfileData({
                name: user.name || "",
                age: user.age || "",
                yearly_income: user.yearly_income || "",
                phone: user.phone || "",
                avatar_color: user.avatar_color || "#4f46e5",
            });
        }
    }, [user]);

    const handleProfileChange = (e) => {
        const { name, value } = e.target;
        setProfileData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handlePasswordChange = (e) => {
        const { name, value } = e.target;
        setPasswordData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleProfileSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError("");
        setSuccess("");

        try {
            const dataToSend = {
                name: profileData.name,
                age: profileData.age ? parseInt(profileData.age) : null,
                yearly_income: profileData.yearly_income ? parseFloat(profileData.yearly_income) : null,
                phone: profileData.phone || null,
                avatar_color: profileData.avatar_color,
            };

            await authAPI.updateProfile(dataToSend);
            setSuccess("Profile updated successfully!");

            if (refreshUser) {
                await refreshUser();
            }
        } catch (err) {
            setError(err.response?.data?.error || "Failed to update profile");
        } finally {
            setLoading(false);
        }
    };

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError("");
        setSuccess("");

        if (passwordData.new_password !== passwordData.confirm_password) {
            setError("New passwords do not match");
            setLoading(false);
            return;
        }

        if (passwordData.new_password.length < 6) {
            setError("Password must be at least 6 characters");
            setLoading(false);
            return;
        }

        try {
            await authAPI.changePassword(passwordData);
            setSuccess("Password changed successfully!");
            setPasswordData({
                current_password: "",
                new_password: "",
                confirm_password: "",
            });
        } catch (err) {
            setError(err.response?.data?.error || "Failed to change password");
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount) => {
        if (!amount) return "";
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0,
        }).format(amount);
    };

    if (!user) {
        return (
            <div className="loading-container">
                <div className="loading-spinner"></div>
                <p>Loading...</p>
            </div>
        );
    }

    return (
        <div className="profile-container">
            <div className="profile-header">
                <button onClick={() => navigate(-1)} className="back-btn">
                    ← Back
                </button>
                <h1>My Profile</h1>
            </div>

            {error && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            <div className="profile-content">
                {/* Profile Card */}
                <div className="profile-card">
                    <div
                        className="profile-avatar-large"
                        style={{ backgroundColor: profileData.avatar_color }}
                    >
                        {user.initials}
                    </div>
                    <h2>{user.name}</h2>
                    <p className="profile-email">{user.email}</p>
                    <div className="profile-badges">
                        {user.is_premium && (
                            <span className="badge premium">💎 Premium</span>
                        )}
                        {user.is_admin && (
                            <span className="badge admin">⚙️ Admin</span>
                        )}
                    </div>
                    <p className="member-since">
                        Member since {new Date(user.created_at).toLocaleDateString("en-IN", {
                            month: "long",
                            year: "numeric"
                        })}
                    </p>
                </div>

                {/* Tabs */}
                <div className="profile-tabs-container">
                    <div className="profile-tabs">
                        <button
                            className={`tab-btn ${activeTab === "profile" ? "active" : ""}`}
                            onClick={() => setActiveTab("profile")}
                        >
                            👤 Edit Profile
                        </button>
                        <button
                            className={`tab-btn ${activeTab === "password" ? "active" : ""}`}
                            onClick={() => setActiveTab("password")}
                        >
                            🔒 Change Password
                        </button>
                    </div>

                    <div className="tab-content">
                        {activeTab === "profile" && (
                            <form onSubmit={handleProfileSubmit} className="profile-form">
                                <div className="form-group">
                                    <label htmlFor="name">Full Name</label>
                                    <input
                                        type="text"
                                        id="name"
                                        name="name"
                                        value={profileData.name}
                                        onChange={handleProfileChange}
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Avatar Color</label>
                                    <div className="color-picker">
                                        {avatarColors.map((color) => (
                                            <button
                                                key={color}
                                                type="button"
                                                className={`color-option ${profileData.avatar_color === color ? "selected" : ""}`}
                                                style={{ backgroundColor: color }}
                                                onClick={() => setProfileData(prev => ({ ...prev, avatar_color: color }))}
                                            />
                                        ))}
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="age">Age</label>
                                        <input
                                            type="number"
                                            id="age"
                                            name="age"
                                            value={profileData.age}
                                            onChange={handleProfileChange}
                                            placeholder="Enter your age"
                                            min="1"
                                            max="150"
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="phone">Phone Number</label>
                                        <input
                                            type="tel"
                                            id="phone"
                                            name="phone"
                                            value={profileData.phone}
                                            onChange={handleProfileChange}
                                            placeholder="+91 9876543210"
                                        />
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="yearly_income">Yearly Income (₹)</label>
                                    <input
                                        type="number"
                                        id="yearly_income"
                                        name="yearly_income"
                                        value={profileData.yearly_income}
                                        onChange={handleProfileChange}
                                        placeholder="Enter your yearly income"
                                        min="0"
                                        step="1000"
                                    />
                                    {profileData.yearly_income && (
                                        <span className="income-formatted">
                                            {formatCurrency(profileData.yearly_income)}
                                        </span>
                                    )}
                                </div>

                                <div className="form-actions">
                                    <button
                                        type="submit"
                                        className="btn btn-primary"
                                        disabled={loading}
                                    >
                                        {loading ? "Saving..." : "Save Changes"}
                                    </button>
                                </div>
                            </form>
                        )}

                        {activeTab === "password" && (
                            <form onSubmit={handlePasswordSubmit} className="password-form">
                                <div className="form-group">
                                    <label htmlFor="current_password">Current Password</label>
                                    <input
                                        type="password"
                                        id="current_password"
                                        name="current_password"
                                        value={passwordData.current_password}
                                        onChange={handlePasswordChange}
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="new_password">New Password</label>
                                    <input
                                        type="password"
                                        id="new_password"
                                        name="new_password"
                                        value={passwordData.new_password}
                                        onChange={handlePasswordChange}
                                        placeholder="At least 6 characters"
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="confirm_password">Confirm New Password</label>
                                    <input
                                        type="password"
                                        id="confirm_password"
                                        name="confirm_password"
                                        value={passwordData.confirm_password}
                                        onChange={handlePasswordChange}
                                        required
                                    />
                                </div>

                                <div className="form-actions">
                                    <button
                                        type="submit"
                                        className="btn btn-primary"
                                        disabled={loading}
                                    >
                                        {loading ? "Changing..." : "Change Password"}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Profile;
