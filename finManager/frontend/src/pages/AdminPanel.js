import React, { useState, useEffect } from "react";
import { adminAPI } from "../services/api";
import ConfirmModal from "../components/ConfirmModal";

const AdminPanel = () => {
    const [mutualFunds, setMutualFunds] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [showModal, setShowModal] = useState(false);
    const [showRiskModal, setShowRiskModal] = useState(false);
    const [editingFund, setEditingFund] = useState(null);
    const [riskFund, setRiskFund] = useState(null);
    const [formData, setFormData] = useState({
        name: "",
        category: "",
        description: "",
        current_nav: "",
        is_active: true,
    });
    const [riskFormData, setRiskFormData] = useState({
        is_risky: false,
        risk_comments: "",
    });

    // NAV Update state
    const [navDate, setNavDate] = useState(
        new Date().toISOString().split("T")[0],
    );
    const [navFile, setNavFile] = useState(null);
    const [navUploading, setNavUploading] = useState(false);
    const [navPreview, setNavPreview] = useState(null);
    const [showNavConfirmModal, setShowNavConfirmModal] = useState(false);
    const [navApplying, setNavApplying] = useState(false);

    // NAV History state
    const [showNavHistoryModal, setShowNavHistoryModal] = useState(false);
    const [navHistoryFund, setNavHistoryFund] = useState(null);
    const [navHistory, setNavHistory] = useState([]);
    const [navHistoryLoading, setNavHistoryLoading] = useState(false);

    // Confirmation modal state
    const [confirmModal, setConfirmModal] = useState({
        isOpen: false,
        title: "",
        message: "",
        confirmText: "",
        cancelText: "Cancel",
        variant: "warning",
        onConfirm: () => {},
    });

    const categories = [
        "Large Cap",
        "Mid Cap",
        "Small Cap",
        "Large & Mid Cap",
        "Flexi Cap",
        "Multi Cap",
        "Index Fund",
        "ELSS",
        "Hybrid",
        "Debt",
        "Liquid",
        "Sectoral",
    ];

    useEffect(() => {
        fetchMutualFunds();
    }, []);

    const fetchMutualFunds = async () => {
        try {
            const response = await adminAPI.getAllMutualFunds();
            setMutualFunds(response.data.mutual_funds);
        } catch (err) {
            setError("Failed to load mutual funds");
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
        }));
    };

    const openAddModal = () => {
        setEditingFund(null);
        setFormData({
            name: "",
            category: "",
            description: "",
            current_nav: "",
            is_active: true,
        });
        setShowModal(true);
    };

    const openEditModal = (fund) => {
        setEditingFund(fund);
        setFormData({
            name: fund.name,
            category: fund.category,
            description: fund.description || "",
            current_nav: fund.current_nav,
            is_active: fund.is_active,
        });
        setShowModal(true);
    };

    const closeModal = () => {
        setShowModal(false);
        setEditingFund(null);
        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSuccess("");

        try {
            if (editingFund) {
                await adminAPI.updateMutualFund(editingFund.id, formData);
                setSuccess("Mutual fund updated successfully!");
            } else {
                await adminAPI.createMutualFund(formData);
                setSuccess("Mutual fund created successfully!");
            }
            fetchMutualFunds();
            closeModal();
        } catch (err) {
            setError(err.response?.data?.error || "Operation failed");
        }
    };

    const handleDeactivate = (fundId) => {
        setConfirmModal({
            isOpen: true,
            title: "Deactivate Mutual Fund",
            message:
                "Are you sure you want to deactivate this mutual fund? Users will no longer be able to make new investments in this fund.",
            confirmText: "Deactivate",
            cancelText: "Cancel",
            variant: "warning",
            onConfirm: async () => {
                closeConfirmModal();
                try {
                    await adminAPI.deleteMutualFund(fundId);
                    setSuccess("Mutual fund deactivated successfully!");
                    fetchMutualFunds();
                } catch (err) {
                    setError(
                        err.response?.data?.error || "Failed to deactivate",
                    );
                }
            },
        });
    };

    const handleActivate = async (fund) => {
        try {
            await adminAPI.updateMutualFund(fund.id, {
                ...fund,
                is_active: true,
            });
            setSuccess("Mutual fund activated successfully!");
            fetchMutualFunds();
        } catch (err) {
            setError(err.response?.data?.error || "Failed to activate");
        }
    };

    const handlePermanentDelete = (fundId, fundName) => {
        setConfirmModal({
            isOpen: true,
            title: "Permanently Delete Fund",
            message: `Are you sure you want to permanently delete "${fundName}"? This action cannot be undone.`,
            confirmText: "Delete Permanently",
            cancelText: "Cancel",
            variant: "danger",
            onConfirm: async () => {
                closeConfirmModal();
                try {
                    await adminAPI.permanentlyDeleteMutualFund(fundId);
                    setSuccess("Mutual fund permanently deleted!");
                    fetchMutualFunds();
                } catch (err) {
                    setError(err.response?.data?.error || "Failed to delete");
                }
            },
        });
    };

    const closeConfirmModal = () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
    };

    const openRiskModal = (fund) => {
        setRiskFund(fund);
        setRiskFormData({
            is_risky: fund.is_risky || false,
            risk_comments: fund.risk_comments || "",
        });
        setShowRiskModal(true);
    };

    const closeRiskModal = () => {
        setShowRiskModal(false);
        setRiskFund(null);
        setRiskFormData({ is_risky: false, risk_comments: "" });
    };

    const handleRiskFormChange = (e) => {
        const { name, value, type, checked } = e.target;
        setRiskFormData((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
        }));
    };

    const handleRiskSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSuccess("");

        try {
            await adminAPI.updateFundRiskStatus(riskFund.id, riskFormData);
            setSuccess(
                riskFormData.is_risky
                    ? "Fund marked as risky!"
                    : "Risk status cleared!",
            );
            fetchMutualFunds();
            closeRiskModal();
        } catch (err) {
            setError(
                err.response?.data?.error || "Failed to update risk status",
            );
        }
    };

    // NAV Update handlers
    const handleExportCSV = async () => {
        try {
            const response = await adminAPI.exportFundsCSV();
            const blob = new Blob([response.data], { type: "text/csv" });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `mutual_funds_nav_${new Date().toISOString().split("T")[0]}.csv`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            setSuccess("CSV exported successfully!");
        } catch (err) {
            setError(err.response?.data?.error || "Failed to export CSV");
        }
    };

    const handleNavFileChange = (e) => {
        const file = e.target.files[0];
        if (file && file.name.endsWith(".csv")) {
            setNavFile(file);
            setNavPreview(null);
            setError("");
        } else if (file) {
            setError("Please select a CSV file");
            setNavFile(null);
        }
    };

    const handlePreviewNav = async () => {
        if (!navFile) {
            setError("Please select a CSV file to upload");
            return;
        }

        setNavUploading(true);
        setError("");
        setSuccess("");
        setNavPreview(null);

        try {
            const response = await adminAPI.previewNavUpdate(navFile, navDate);
            setNavPreview(response.data);

            if (response.data.changes_count === 0) {
                setError("No NAV changes detected in the uploaded file");
            }
        } catch (err) {
            setError(
                err.response?.data?.error || "Failed to preview NAV changes",
            );
            if (err.response?.data) {
                setNavPreview(err.response.data);
            }
        } finally {
            setNavUploading(false);
        }
    };

    const handleConfirmNavUpdate = () => {
        if (!navPreview || navPreview.changes_count === 0) {
            setError("No changes to apply");
            return;
        }
        setShowNavConfirmModal(true);
    };

    const handleApplyNavUpdate = async () => {
        setShowNavConfirmModal(false);
        setNavApplying(true);
        setError("");
        setSuccess("");

        try {
            const response = await adminAPI.applyNavUpdate(navFile, navDate);
            setSuccess(response.data.message);
            fetchMutualFunds();

            // Reset everything
            setNavFile(null);
            setNavPreview(null);
            const fileInput = document.getElementById("nav-csv-upload");
            if (fileInput) fileInput.value = "";
        } catch (err) {
            setError(err.response?.data?.error || "Failed to apply NAV update");
        } finally {
            setNavApplying(false);
        }
    };

    const handleCancelPreview = () => {
        setNavPreview(null);
        setNavFile(null);
        const fileInput = document.getElementById("nav-csv-upload");
        if (fileInput) fileInput.value = "";
    };

    // NAV History handlers
    const openNavHistoryModal = async (fund) => {
        setNavHistoryFund(fund);
        setShowNavHistoryModal(true);
        setNavHistoryLoading(true);

        try {
            const response = await adminAPI.getFundNavHistory(fund.id, 30);
            setNavHistory(response.data.nav_history);
        } catch (err) {
            setError(err.response?.data?.error || "Failed to load NAV history");
        } finally {
            setNavHistoryLoading(false);
        }
    };

    const closeNavHistoryModal = () => {
        setShowNavHistoryModal(false);
        setNavHistoryFund(null);
        setNavHistory([]);
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2,
        }).format(amount);
    };

    if (loading) {
        return (
            <div className="loading-container">
                <div className="loading-spinner"></div>
                <p>Loading admin panel...</p>
            </div>
        );
    }

    return (
        <div className="admin-panel">
            <div className="admin-header">
                <div>
                    <h1>Admin Panel</h1>
                    <p>Manage mutual funds and system settings</p>
                </div>
                <button onClick={openAddModal} className="btn btn-primary">
                    + Add Mutual Fund
                </button>
            </div>

            {error && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            {/* Stats */}
            <div className="admin-stats">
                <div className="stat-card">
                    <h3>{mutualFunds.length}</h3>
                    <p>Total Funds</p>
                </div>
                <div className="stat-card">
                    <h3>{mutualFunds.filter((f) => f.is_active).length}</h3>
                    <p>Active Funds</p>
                </div>
                <div className="stat-card">
                    <h3>{mutualFunds.filter((f) => !f.is_active).length}</h3>
                    <p>Inactive Funds</p>
                </div>
                <div className="stat-card risky-stat">
                    <h3>{mutualFunds.filter((f) => f.is_risky).length}</h3>
                    <p>⚠️ Risky Funds</p>
                </div>
            </div>

            {/* NAV Update Section */}
            <div className="nav-update-section">
                <div className="nav-update-card">
                    <div className="nav-update-header">
                        <h2>📊 Update NAV</h2>
                        <p>
                            Upload a CSV file to update NAV values for multiple
                            funds at once
                        </p>
                    </div>

                    <div className="nav-update-content">
                        {!navPreview ? (
                            <>
                                <div className="nav-update-row">
                                    <div className="nav-update-field">
                                        <label htmlFor="nav-date">
                                            NAV Date
                                        </label>
                                        <input
                                            type="date"
                                            id="nav-date"
                                            value={navDate}
                                            onChange={(e) =>
                                                setNavDate(e.target.value)
                                            }
                                            max={
                                                new Date()
                                                    .toISOString()
                                                    .split("T")[0]
                                            }
                                        />
                                    </div>

                                    <div className="nav-update-field">
                                        <label htmlFor="nav-csv-upload">
                                            CSV File
                                        </label>
                                        <input
                                            type="file"
                                            id="nav-csv-upload"
                                            accept=".csv"
                                            onChange={handleNavFileChange}
                                        />
                                    </div>
                                </div>

                                <div className="nav-update-actions">
                                    <button
                                        onClick={handleExportCSV}
                                        className="btn btn-secondary"
                                    >
                                        📥 Export Current NAV
                                    </button>
                                    <button
                                        onClick={handlePreviewNav}
                                        className="btn btn-primary"
                                        disabled={!navFile || navUploading}
                                    >
                                        {navUploading
                                            ? "Processing..."
                                            : "👁️ Preview Changes"}
                                    </button>
                                </div>

                                <div className="nav-update-help">
                                    <p>
                                        <strong>Instructions:</strong>
                                    </p>
                                    <ol>
                                        <li>
                                            Click "Export Current NAV" to
                                            download the current fund list
                                            (ordered by Fund ID)
                                        </li>
                                        <li>
                                            Update the <code>current_nav</code>{" "}
                                            column with new values (or add a{" "}
                                            <code>new_nav</code> column)
                                        </li>
                                        <li>
                                            Select the NAV date and click
                                            "Preview Changes" to review before
                                            applying
                                        </li>
                                    </ol>
                                </div>
                            </>
                        ) : (
                            <div className="nav-preview-section">
                                <div className="nav-preview-header">
                                    <h3>📋 Preview NAV Changes</h3>
                                    <p>
                                        NAV Date:{" "}
                                        <strong>{navPreview.nav_date}</strong>
                                    </p>
                                </div>

                                {navPreview.changes_count > 0 && (
                                    <div className="nav-preview-table-container">
                                        <table className="nav-preview-table">
                                            <thead>
                                                <tr>
                                                    <th>Fund ID</th>
                                                    <th>Fund Name</th>
                                                    <th>Category</th>
                                                    <th>Current NAV</th>
                                                    <th>New NAV</th>
                                                    <th>Change</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {navPreview.preview_changes.map(
                                                    (change, idx) => (
                                                        <tr key={idx}>
                                                            <td>
                                                                {change.fund_id}
                                                            </td>
                                                            <td className="fund-name">
                                                                {
                                                                    change.fund_name
                                                                }
                                                            </td>
                                                            <td>
                                                                <span className="category-badge">
                                                                    {
                                                                        change.category
                                                                    }
                                                                </span>
                                                            </td>
                                                            <td>
                                                                {formatCurrency(
                                                                    change.old_nav,
                                                                )}
                                                            </td>
                                                            <td className="new-nav">
                                                                {formatCurrency(
                                                                    change.new_nav,
                                                                )}
                                                            </td>
                                                            <td
                                                                className={
                                                                    change.change >=
                                                                    0
                                                                        ? "text-success"
                                                                        : "text-danger"
                                                                }
                                                            >
                                                                {change.change >=
                                                                0
                                                                    ? "+"
                                                                    : ""}
                                                                {formatCurrency(
                                                                    change.change,
                                                                )}
                                                                <br />
                                                                <small>
                                                                    (
                                                                    {change.change_percent >=
                                                                    0
                                                                        ? "+"
                                                                        : ""}
                                                                    {
                                                                        change.change_percent
                                                                    }
                                                                    %)
                                                                </small>
                                                            </td>
                                                        </tr>
                                                    ),
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                )}

                                {navPreview.errors &&
                                    navPreview.errors.length > 0 && (
                                        <div className="nav-error-list">
                                            <p className="result-error">
                                                ⚠ {navPreview.error_count}{" "}
                                                error(s) found:
                                            </p>
                                            <ul>
                                                {navPreview.errors
                                                    .slice(0, 5)
                                                    .map((err, idx) => (
                                                        <li key={idx}>{err}</li>
                                                    ))}
                                                {navPreview.errors.length >
                                                    5 && (
                                                    <li>
                                                        ...and{" "}
                                                        {navPreview.errors
                                                            .length - 5}{" "}
                                                        more errors
                                                    </li>
                                                )}
                                            </ul>
                                        </div>
                                    )}

                                <div className="nav-preview-summary">
                                    <p>
                                        <strong>
                                            {navPreview.changes_count}
                                        </strong>{" "}
                                        fund(s) will be updated
                                        {navPreview.error_count > 0 && (
                                            <span className="text-warning">
                                                {" "}
                                                ({navPreview.error_count} rows
                                                skipped due to errors)
                                            </span>
                                        )}
                                    </p>
                                </div>

                                <div className="nav-preview-actions">
                                    <button
                                        onClick={handleCancelPreview}
                                        className="btn btn-secondary"
                                    >
                                        ← Cancel
                                    </button>
                                    <button
                                        onClick={handleConfirmNavUpdate}
                                        className="btn btn-primary"
                                        disabled={
                                            navPreview.changes_count === 0 ||
                                            navApplying
                                        }
                                    >
                                        {navApplying
                                            ? "Applying..."
                                            : "✓ Apply Changes"}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Mutual Funds Table */}
            <div className="admin-table-section">
                <h2>Mutual Funds</h2>
                <div className="table-container">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Name</th>
                                <th>Category</th>
                                <th>Current NAV</th>
                                <th>Status</th>
                                <th>Risk</th>
                                <th>Created</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {mutualFunds.map((fund) => (
                                <tr
                                    key={fund.id}
                                    className={
                                        !fund.is_active ? "inactive-row" : ""
                                    }
                                >
                                    <td>{fund.id}</td>
                                    <td className="fund-name">{fund.name}</td>
                                    <td>
                                        <span className="category-badge">
                                            {fund.category}
                                        </span>
                                    </td>
                                    <td>{formatCurrency(fund.current_nav)}</td>
                                    <td>
                                        <span
                                            className={`status-badge ${fund.is_active ? "active" : "inactive"}`}
                                        >
                                            {fund.is_active
                                                ? "Active"
                                                : "Inactive"}
                                        </span>
                                    </td>
                                    <td>
                                        {fund.is_risky ? (
                                            <span
                                                className="risk-indicator risky"
                                                title={
                                                    fund.risk_comments ||
                                                    "Marked as risky"
                                                }
                                            >
                                                ⚠️ Risky
                                            </span>
                                        ) : (
                                            <span className="risk-indicator safe">
                                                ✓ Safe
                                            </span>
                                        )}
                                    </td>
                                    <td>
                                        {new Date(
                                            fund.created_at,
                                        ).toLocaleDateString("en-IN")}
                                    </td>
                                    <td className="actions-cell">
                                        <button
                                            onClick={() => openEditModal(fund)}
                                            className="btn btn-sm btn-secondary"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            onClick={() => openRiskModal(fund)}
                                            className={`btn btn-sm ${fund.is_risky ? "btn-warning" : "btn-outline"}`}
                                        >
                                            {fund.is_risky
                                                ? "⚠️ Risk"
                                                : "Mark Risk"}
                                        </button>
                                        <button
                                            onClick={() =>
                                                openNavHistoryModal(fund)
                                            }
                                            className="btn btn-sm btn-outline"
                                            title="View NAV History"
                                        >
                                            📈 History
                                        </button>
                                        {fund.is_active ? (
                                            <button
                                                onClick={() =>
                                                    handleDeactivate(fund.id)
                                                }
                                                className="btn btn-sm btn-warning"
                                            >
                                                Deactivate
                                            </button>
                                        ) : (
                                            <>
                                                <button
                                                    onClick={() =>
                                                        handleActivate(fund)
                                                    }
                                                    className="btn btn-sm btn-success"
                                                >
                                                    Activate
                                                </button>
                                                <button
                                                    onClick={() =>
                                                        handlePermanentDelete(
                                                            fund.id,
                                                            fund.name,
                                                        )
                                                    }
                                                    className="btn btn-sm btn-danger"
                                                >
                                                    Delete
                                                </button>
                                            </>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            {showModal && (
                <div className="modal-overlay" onClick={closeModal}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>
                                {editingFund
                                    ? "Edit Mutual Fund"
                                    : "Add New Mutual Fund"}
                            </h2>
                            <button
                                onClick={closeModal}
                                className="modal-close"
                            >
                                &times;
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="modal-form">
                            <div className="form-group">
                                <label htmlFor="name">Fund Name</label>
                                <input
                                    type="text"
                                    id="name"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder="Enter fund name"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="category">Category</label>
                                <select
                                    id="category"
                                    name="category"
                                    value={formData.category}
                                    onChange={handleChange}
                                    required
                                >
                                    <option value="">
                                        -- Select Category --
                                    </option>
                                    {categories.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group">
                                <label htmlFor="description">Description</label>
                                <textarea
                                    id="description"
                                    name="description"
                                    value={formData.description}
                                    onChange={handleChange}
                                    placeholder="Enter fund description"
                                    rows="3"
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="current_nav">
                                    Current NAV (₹)
                                </label>
                                <input
                                    type="number"
                                    id="current_nav"
                                    name="current_nav"
                                    value={formData.current_nav}
                                    onChange={handleChange}
                                    placeholder="e.g., 45.50"
                                    step="0.01"
                                    min="0"
                                    required
                                />
                            </div>

                            {editingFund && (
                                <div className="form-group checkbox-group">
                                    <label>
                                        <input
                                            type="checkbox"
                                            name="is_active"
                                            checked={formData.is_active}
                                            onChange={handleChange}
                                        />
                                        Active
                                    </label>
                                </div>
                            )}

                            <div className="modal-actions">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="btn btn-secondary"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                >
                                    {editingFund ? "Update Fund" : "Add Fund"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Risk Modal */}
            {showRiskModal && riskFund && (
                <div className="modal-overlay" onClick={closeRiskModal}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>⚠️ Manage Risk Status</h2>
                            <button
                                onClick={closeRiskModal}
                                className="modal-close"
                            >
                                &times;
                            </button>
                        </div>

                        <form
                            onSubmit={handleRiskSubmit}
                            className="modal-form"
                        >
                            <div className="risk-fund-info">
                                <p>
                                    <strong>Fund:</strong> {riskFund.name}
                                </p>
                                <p>
                                    <strong>Category:</strong>{" "}
                                    {riskFund.category}
                                </p>
                            </div>

                            <div className="form-group checkbox-group">
                                <label className="risk-checkbox-label">
                                    <input
                                        type="checkbox"
                                        name="is_risky"
                                        checked={riskFormData.is_risky}
                                        onChange={handleRiskFormChange}
                                    />
                                    <span className="risk-checkbox-text">
                                        Mark this fund as risky
                                    </span>
                                </label>
                                <small className="form-hint">
                                    Users with investments in this fund will see
                                    a warning on their dashboard.
                                </small>
                            </div>

                            {riskFormData.is_risky && (
                                <div className="form-group">
                                    <label htmlFor="risk_comments">
                                        Risk Comments
                                    </label>
                                    <textarea
                                        id="risk_comments"
                                        name="risk_comments"
                                        value={riskFormData.risk_comments}
                                        onChange={handleRiskFormChange}
                                        placeholder="Enter reason or comments about why this fund is risky (e.g., 'High volatility due to market conditions', 'Fund manager change', etc.)"
                                        rows="4"
                                    />
                                    <small className="form-hint">
                                        This comment will be visible to users.
                                    </small>
                                </div>
                            )}

                            <div className="modal-actions">
                                <button
                                    type="button"
                                    onClick={closeRiskModal}
                                    className="btn btn-secondary"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className={`btn ${riskFormData.is_risky ? "btn-warning" : "btn-success"}`}
                                >
                                    {riskFormData.is_risky
                                        ? "Mark as Risky"
                                        : "Clear Risk Status"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Confirmation Modal */}
            <ConfirmModal
                isOpen={confirmModal.isOpen}
                title={confirmModal.title}
                message={confirmModal.message}
                confirmText={confirmModal.confirmText}
                cancelText={confirmModal.cancelText}
                variant={confirmModal.variant}
                onConfirm={confirmModal.onConfirm}
                onCancel={closeConfirmModal}
            />

            {/* NAV Update Confirmation Modal */}
            {showNavConfirmModal && (
                <div
                    className="modal-overlay"
                    onClick={() => setShowNavConfirmModal(false)}
                >
                    <div
                        className="modal nav-confirm-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="nav-confirm-content">
                            <div className="nav-confirm-icon">⚠️</div>
                            <h2>Confirm NAV Update</h2>
                            <p>
                                You are about to update NAV values for{" "}
                                <strong>
                                    {navPreview?.changes_count} fund(s)
                                </strong>{" "}
                                with date{" "}
                                <strong>{navPreview?.nav_date}</strong>.
                            </p>
                            <div className="nav-confirm-info">
                                <strong>ℹ️ Note:</strong> NAV history will be
                                recorded for tracking purposes.
                            </div>
                            <div className="nav-confirm-warning">
                                <strong>⚠️ Warning:</strong> This action cannot
                                be undone. Current NAV values will be updated to
                                the new values.
                            </div>
                            <div className="nav-confirm-actions">
                                <button
                                    onClick={() =>
                                        setShowNavConfirmModal(false)
                                    }
                                    className="btn btn-secondary"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleApplyNavUpdate}
                                    className="btn btn-warning"
                                    disabled={navApplying}
                                >
                                    {navApplying
                                        ? "Applying..."
                                        : "Yes, Update NAV"}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* NAV History Modal */}
            {showNavHistoryModal && navHistoryFund && (
                <div className="modal-overlay" onClick={closeNavHistoryModal}>
                    <div
                        className="modal nav-history-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-header">
                            <h2>📈 NAV History</h2>
                            <button
                                onClick={closeNavHistoryModal}
                                className="modal-close"
                            >
                                &times;
                            </button>
                        </div>

                        <div className="modal-body">
                            <div className="nav-history-fund-info">
                                <h3>{navHistoryFund.name}</h3>
                                <p>
                                    <span className="category-badge">
                                        {navHistoryFund.category}
                                    </span>
                                    <span className="current-nav">
                                        Current NAV:{" "}
                                        {formatCurrency(
                                            navHistoryFund.current_nav,
                                        )}
                                    </span>
                                </p>
                            </div>

                            {navHistoryLoading ? (
                                <div className="nav-history-loading">
                                    <div className="loading-spinner"></div>
                                    <p>Loading history...</p>
                                </div>
                            ) : navHistory.length === 0 ? (
                                <div className="nav-history-empty">
                                    <p>No NAV history recorded yet.</p>
                                    <small>
                                        NAV history will be recorded when you
                                        update NAV values.
                                    </small>
                                </div>
                            ) : (
                                <div className="nav-history-table-container">
                                    <table className="nav-history-table">
                                        <thead>
                                            <tr>
                                                <th>Date</th>
                                                <th>NAV</th>
                                                <th>Previous NAV</th>
                                                <th>Change</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {navHistory.map((record, idx) => (
                                                <tr key={idx}>
                                                    <td>
                                                        {new Date(
                                                            record.nav_date,
                                                        ).toLocaleDateString(
                                                            "en-IN",
                                                        )}
                                                    </td>
                                                    <td className="nav-value">
                                                        {formatCurrency(
                                                            record.nav_value,
                                                        )}
                                                    </td>
                                                    <td>
                                                        {record.previous_nav
                                                            ? formatCurrency(
                                                                  record.previous_nav,
                                                              )
                                                            : "-"}
                                                    </td>
                                                    <td
                                                        className={
                                                            record.change_amount >=
                                                            0
                                                                ? "text-success"
                                                                : "text-danger"
                                                        }
                                                    >
                                                        {record.change_amount !==
                                                        null ? (
                                                            <>
                                                                {record.change_amount >=
                                                                0
                                                                    ? "+"
                                                                    : ""}
                                                                {formatCurrency(
                                                                    record.change_amount,
                                                                )}
                                                                <br />
                                                                <small>
                                                                    (
                                                                    {record.change_percent >=
                                                                    0
                                                                        ? "+"
                                                                        : ""}
                                                                    {record.change_percent?.toFixed(
                                                                        2,
                                                                    )}
                                                                    %)
                                                                </small>
                                                            </>
                                                        ) : (
                                                            "-"
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        <div className="modal-footer">
                            <button
                                onClick={closeNavHistoryModal}
                                className="btn btn-secondary"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminPanel;
