import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { investmentsAPI } from "../services/api";
import ConfirmModal from "../components/ConfirmModal";

const Dashboard = () => {
    const [investments, setInvestments] = useState([]);
    const [summary, setSummary] = useState({
        total_invested: 0,
        total_current_value: 0,
        total_gain_loss: 0,
        total_gain_loss_percentage: 0,
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [uploadStatus, setUploadStatus] = useState("");
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef(null);

    // CSV Preview state
    const [csvFile, setCsvFile] = useState(null);
    const [csvPreview, setCsvPreview] = useState(null);
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [uploadMode, setUploadMode] = useState("add"); // "add" or "replace"
    const [applying, setApplying] = useState(false);

    // Confirmation modal state
    const [confirmModal, setConfirmModal] = useState({
        isOpen: false,
        title: "",
        message: "",
        confirmText: "",
        cancelText: "Cancel",
        variant: "danger",
        onConfirm: () => {},
    });

    useEffect(() => {
        fetchInvestments();
    }, []);

    const fetchInvestments = async () => {
        try {
            const response = await investmentsAPI.getAll();
            setInvestments(response.data.investments);
            setSummary(response.data.summary);
        } catch (err) {
            setError("Failed to load investments");
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = (investmentId, fundName) => {
        setConfirmModal({
            isOpen: true,
            title: "Delete Investment",
            message: `Are you sure you want to delete your investment in "${fundName}"? This action cannot be undone.`,
            confirmText: "Delete",
            cancelText: "Cancel",
            variant: "danger",
            onConfirm: async () => {
                closeConfirmModal();
                try {
                    await investmentsAPI.delete(investmentId);
                    fetchInvestments();
                } catch (err) {
                    setError("Failed to delete investment");
                }
            },
        });
    };

    const closeConfirmModal = () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
    };

    const handleFileSelect = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        if (!file.name.endsWith(".csv")) {
            setError("Please upload a CSV file");
            return;
        }

        setCsvFile(file);
        setUploading(true);
        setError("");
        setUploadStatus("");
        setCsvPreview(null);

        try {
            const response = await investmentsAPI.previewCSV(file);
            setCsvPreview(response.data);
            setShowUploadModal(true);

            if (response.data.investments_count === 0) {
                setError("No valid investments found in the CSV file");
            }
        } catch (err) {
            setError(err.response?.data?.error || "Failed to preview CSV");
            setCsvFile(null);
        } finally {
            setUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const handleApplyUpload = async () => {
        if (!csvFile || !csvPreview) return;

        setApplying(true);
        setError("");

        try {
            const response = await investmentsAPI.uploadCSV(
                csvFile,
                uploadMode,
            );
            setUploadStatus(response.data.message);
            fetchInvestments();
            closeUploadModal();
        } catch (err) {
            setError(
                err.response?.data?.error || "Failed to upload investments",
            );
        } finally {
            setApplying(false);
        }
    };

    const closeUploadModal = () => {
        setShowUploadModal(false);
        setCsvPreview(null);
        setCsvFile(null);
        setUploadMode("add");
    };

    const downloadSampleCSV = () => {
        window.open("/sample_investments.csv", "_blank");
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
                <p>Loading your investments...</p>
            </div>
        );
    }

    return (
        <div className="dashboard">
            <div className="dashboard-header">
                <h1>Investment Dashboard</h1>
                <div className="header-actions">
                    <Link to="/add-investment" className="btn btn-primary">
                        + Add Investment
                    </Link>
                </div>
            </div>

            {error && <div className="alert alert-error">{error}</div>}
            {uploadStatus && (
                <div className="alert alert-success">{uploadStatus}</div>
            )}

            {/* Risky Funds Alert */}
            {investments.filter((inv) => inv.is_risky).length > 0 && (
                <div className="risky-funds-alert">
                    <div className="alert alert-warning">
                        <h3>⚠️ Risk Alert</h3>
                        <p>
                            Some of your investments have been marked as risky
                            by the administrator:
                        </p>
                        <ul className="risky-funds-list">
                            {investments
                                .filter((inv) => inv.is_risky)
                                .reduce((unique, inv) => {
                                    if (
                                        !unique.find(
                                            (u) =>
                                                u.mutual_fund_id ===
                                                inv.mutual_fund_id,
                                        )
                                    ) {
                                        unique.push(inv);
                                    }
                                    return unique;
                                }, [])
                                .map((inv) => (
                                    <li key={inv.mutual_fund_id}>
                                        <strong>{inv.mutual_fund_name}</strong>
                                        {inv.risk_comments && (
                                            <span className="risk-comment">
                                                {" "}
                                                - {inv.risk_comments}
                                            </span>
                                        )}
                                    </li>
                                ))}
                        </ul>
                    </div>
                </div>
            )}

            {/* CSV Upload Section */}
            <div className="csv-upload-section">
                <div className="csv-upload-card">
                    <h3>📁 Bulk Upload Investments</h3>
                    <p>Upload a CSV file to add or replace your investments</p>
                    <div className="csv-upload-actions">
                        <input
                            type="file"
                            accept=".csv"
                            onChange={handleFileSelect}
                            ref={fileInputRef}
                            style={{ display: "none" }}
                            id="csv-upload"
                        />
                        <label
                            htmlFor="csv-upload"
                            className={`btn btn-primary ${uploading ? "disabled" : ""}`}
                        >
                            {uploading ? "Processing..." : "📤 Upload CSV"}
                        </label>
                        <button
                            onClick={downloadSampleCSV}
                            className="btn btn-secondary"
                        >
                            📥 Download Sample CSV
                        </button>
                    </div>
                    <p className="csv-hint">
                        <small>
                            CSV should contain: mutual_fund_name, purchase_date
                            (YYYY-MM-DD), nav, units
                        </small>
                    </p>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="summary-cards">
                <div className="summary-card">
                    <div className="summary-icon invested">💰</div>
                    <div className="summary-content">
                        <h3>Total Invested</h3>
                        <p className="summary-value">
                            {formatCurrency(summary.total_invested)}
                        </p>
                    </div>
                </div>

                <div className="summary-card">
                    <div className="summary-icon current">📈</div>
                    <div className="summary-content">
                        <h3>Current Value</h3>
                        <p className="summary-value">
                            {formatCurrency(summary.total_current_value)}
                        </p>
                    </div>
                </div>

                <div className="summary-card">
                    <div
                        className={`summary-icon ${summary.total_gain_loss >= 0 ? "profit" : "loss"}`}
                    >
                        {summary.total_gain_loss >= 0 ? "📊" : "📉"}
                    </div>
                    <div className="summary-content">
                        <h3>
                            Total{" "}
                            {summary.total_gain_loss >= 0 ? "Gain" : "Loss"}
                        </h3>
                        <p
                            className={`summary-value ${summary.total_gain_loss >= 0 ? "text-success" : "text-danger"}`}
                        >
                            {formatCurrency(summary.total_gain_loss)}
                            <span className="percentage">
                                (
                                {summary.total_gain_loss_percentage >= 0
                                    ? "+"
                                    : ""}
                                {summary.total_gain_loss_percentage}%)
                            </span>
                        </p>
                    </div>
                </div>
            </div>

            {/* Investments Table */}
            <div className="investments-section">
                <h2>Your Investments</h2>

                {investments.length === 0 ? (
                    <div className="empty-state">
                        <div className="empty-icon">📊</div>
                        <h3>No investments yet</h3>
                        <p>Start tracking your mutual fund investments</p>
                        <Link to="/add-investment" className="btn btn-primary">
                            Add Your First Investment
                        </Link>
                    </div>
                ) : (
                    <div className="table-container">
                        <table className="investments-table">
                            <thead>
                                <tr>
                                    <th>Mutual Fund</th>
                                    <th>Category</th>
                                    <th>Purchase Date</th>
                                    <th>Units</th>
                                    <th>Purchase NAV</th>
                                    <th>Current NAV</th>
                                    <th>Invested</th>
                                    <th>Current Value</th>
                                    <th>Gain/Loss</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {investments.map((investment) => {
                                    const gainLoss =
                                        investment.current_value -
                                        investment.invested_amount;
                                    const gainLossPercentage = (
                                        (gainLoss /
                                            investment.invested_amount) *
                                        100
                                    ).toFixed(2);

                                    return (
                                        <tr
                                            key={investment.id}
                                            className={
                                                investment.is_risky
                                                    ? "risky-row"
                                                    : ""
                                            }
                                        >
                                            <td className="fund-name">
                                                {investment.is_risky && (
                                                    <span
                                                        className="risk-badge"
                                                        title={
                                                            investment.risk_comments ||
                                                            "Marked as risky"
                                                        }
                                                    >
                                                        ⚠️{" "}
                                                    </span>
                                                )}
                                                {investment.mutual_fund_name}
                                            </td>
                                            <td>
                                                <span className="category-badge">
                                                    {
                                                        investment.mutual_fund_category
                                                    }
                                                </span>
                                            </td>
                                            <td>
                                                {new Date(
                                                    investment.purchase_date,
                                                ).toLocaleDateString("en-IN")}
                                            </td>
                                            <td>
                                                {investment.units.toFixed(3)}
                                            </td>
                                            <td>
                                                {formatCurrency(investment.nav)}
                                            </td>
                                            <td>
                                                {formatCurrency(
                                                    investment.current_nav,
                                                )}
                                            </td>
                                            <td>
                                                {formatCurrency(
                                                    investment.invested_amount,
                                                )}
                                            </td>
                                            <td>
                                                {formatCurrency(
                                                    investment.current_value,
                                                )}
                                            </td>
                                            <td
                                                className={
                                                    gainLoss >= 0
                                                        ? "text-success"
                                                        : "text-danger"
                                                }
                                            >
                                                {formatCurrency(gainLoss)}
                                                <br />
                                                <small>
                                                    ({gainLossPercentage}%)
                                                </small>
                                            </td>
                                            <td>
                                                <button
                                                    onClick={() =>
                                                        handleDelete(
                                                            investment.id,
                                                            investment.mutual_fund_name,
                                                        )
                                                    }
                                                    className="btn btn-danger btn-sm"
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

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

            {/* CSV Upload Preview Modal */}
            {showUploadModal && csvPreview && (
                <div className="modal-overlay" onClick={closeUploadModal}>
                    <div
                        className="modal upload-preview-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-header">
                            <h2>📋 Preview Upload</h2>
                            <button
                                onClick={closeUploadModal}
                                className="modal-close"
                            >
                                &times;
                            </button>
                        </div>

                        <div className="modal-body">
                            {/* Current Portfolio Summary */}
                            {csvPreview.current_portfolio &&
                                csvPreview.current_portfolio.investments_count >
                                    0 && (
                                    <div className="current-portfolio-summary">
                                        <h4>📊 Current Portfolio</h4>
                                        <div className="portfolio-stats">
                                            <span>
                                                <strong>
                                                    {
                                                        csvPreview
                                                            .current_portfolio
                                                            .investments_count
                                                    }
                                                </strong>{" "}
                                                investments
                                            </span>
                                            <span>
                                                Invested:{" "}
                                                <strong>
                                                    {formatCurrency(
                                                        csvPreview
                                                            .current_portfolio
                                                            .total_invested,
                                                    )}
                                                </strong>
                                            </span>
                                            <span>
                                                Value:{" "}
                                                <strong>
                                                    {formatCurrency(
                                                        csvPreview
                                                            .current_portfolio
                                                            .total_value,
                                                    )}
                                                </strong>
                                            </span>
                                        </div>
                                    </div>
                                )}

                            {/* Upload Mode Selection */}
                            <div className="upload-mode-section">
                                <h4>Choose Upload Mode</h4>
                                <div className="upload-mode-options">
                                    <label
                                        className={`upload-mode-option ${uploadMode === "add" ? "selected" : ""}`}
                                    >
                                        <input
                                            type="radio"
                                            name="uploadMode"
                                            value="add"
                                            checked={uploadMode === "add"}
                                            onChange={(e) =>
                                                setUploadMode(e.target.value)
                                            }
                                        />
                                        <div className="mode-content">
                                            <span className="mode-icon">
                                                ➕
                                            </span>
                                            <div className="mode-text">
                                                <strong>
                                                    Add to Portfolio
                                                </strong>
                                                <small>
                                                    Keep existing investments
                                                    and add new ones from CSV
                                                </small>
                                            </div>
                                        </div>
                                    </label>
                                    <label
                                        className={`upload-mode-option ${uploadMode === "replace" ? "selected" : ""}`}
                                    >
                                        <input
                                            type="radio"
                                            name="uploadMode"
                                            value="replace"
                                            checked={uploadMode === "replace"}
                                            onChange={(e) =>
                                                setUploadMode(e.target.value)
                                            }
                                        />
                                        <div className="mode-content">
                                            <span className="mode-icon">
                                                🔄
                                            </span>
                                            <div className="mode-text">
                                                <strong>
                                                    Replace Portfolio
                                                </strong>
                                                <small>
                                                    Remove all existing
                                                    investments and use only CSV
                                                    data
                                                </small>
                                            </div>
                                        </div>
                                    </label>
                                </div>
                            </div>

                            {/* Preview Table */}
                            {csvPreview.investments_count > 0 && (
                                <div className="preview-investments-section">
                                    <h4>
                                        📄 Investments from CSV (
                                        {csvPreview.investments_count})
                                    </h4>
                                    <div className="preview-table-container">
                                        <table className="preview-table">
                                            <thead>
                                                <tr>
                                                    <th>Fund Name</th>
                                                    <th>Category</th>
                                                    <th>Purchase Date</th>
                                                    <th>Units</th>
                                                    <th>NAV</th>
                                                    <th>Invested</th>
                                                    <th>Current Value</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {csvPreview.preview_investments.map(
                                                    (inv, idx) => (
                                                        <tr
                                                            key={idx}
                                                            className={
                                                                inv.is_risky
                                                                    ? "risky-row"
                                                                    : ""
                                                            }
                                                        >
                                                            <td className="fund-name">
                                                                {inv.is_risky && (
                                                                    <span
                                                                        className="risk-badge"
                                                                        title="Risky Fund"
                                                                    >
                                                                        ⚠️{" "}
                                                                    </span>
                                                                )}
                                                                {
                                                                    inv.mutual_fund_name
                                                                }
                                                            </td>
                                                            <td>
                                                                <span className="category-badge">
                                                                    {
                                                                        inv.mutual_fund_category
                                                                    }
                                                                </span>
                                                            </td>
                                                            <td>
                                                                {new Date(
                                                                    inv.purchase_date,
                                                                ).toLocaleDateString(
                                                                    "en-IN",
                                                                )}
                                                            </td>
                                                            <td>
                                                                {inv.units.toFixed(
                                                                    3,
                                                                )}
                                                            </td>
                                                            <td>
                                                                {formatCurrency(
                                                                    inv.nav,
                                                                )}
                                                            </td>
                                                            <td>
                                                                {formatCurrency(
                                                                    inv.invested_amount,
                                                                )}
                                                            </td>
                                                            <td
                                                                className={
                                                                    inv.gain_loss >=
                                                                    0
                                                                        ? "text-success"
                                                                        : "text-danger"
                                                                }
                                                            >
                                                                {formatCurrency(
                                                                    inv.current_value,
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ),
                                                )}
                                            </tbody>
                                            <tfoot>
                                                <tr>
                                                    <td colSpan="5">
                                                        <strong>Total</strong>
                                                    </td>
                                                    <td>
                                                        <strong>
                                                            {formatCurrency(
                                                                csvPreview.total_new_invested,
                                                            )}
                                                        </strong>
                                                    </td>
                                                    <td></td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {/* Errors */}
                            {csvPreview.errors &&
                                csvPreview.errors.length > 0 && (
                                    <div className="preview-errors">
                                        <h4>
                                            ⚠️ Errors ({csvPreview.error_count})
                                        </h4>
                                        <ul>
                                            {csvPreview.errors
                                                .slice(0, 5)
                                                .map((err, idx) => (
                                                    <li key={idx}>{err}</li>
                                                ))}
                                            {csvPreview.errors.length > 5 && (
                                                <li>
                                                    ...and{" "}
                                                    {csvPreview.errors.length -
                                                        5}{" "}
                                                    more errors
                                                </li>
                                            )}
                                        </ul>
                                    </div>
                                )}

                            {/* Warning */}
                            <div className="upload-warning">
                                <strong>⚠️ Warning:</strong>
                                {uploadMode === "replace" ? (
                                    <span>
                                        {" "}
                                        This will permanently delete all your
                                        existing investments (
                                        {csvPreview.current_portfolio
                                            ?.investments_count || 0}
                                        ) and replace them with the{" "}
                                        {csvPreview.investments_count}{" "}
                                        investment(s) from this CSV. This action
                                        cannot be undone.
                                    </span>
                                ) : (
                                    <span>
                                        {" "}
                                        This will add{" "}
                                        {csvPreview.investments_count} new
                                        investment(s) to your portfolio. This
                                        action cannot be undone.
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="modal-footer">
                            <button
                                onClick={closeUploadModal}
                                className="btn btn-secondary"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleApplyUpload}
                                className={`btn ${uploadMode === "replace" ? "btn-warning" : "btn-primary"}`}
                                disabled={
                                    csvPreview.investments_count === 0 ||
                                    applying
                                }
                            >
                                {applying
                                    ? "Applying..."
                                    : uploadMode === "replace"
                                      ? "🔄 Replace Portfolio"
                                      : "➕ Add to Portfolio"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Dashboard;
