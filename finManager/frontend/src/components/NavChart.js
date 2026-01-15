import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    Filler,
} from "chart.js";
import { Line } from "react-chartjs-2";
import * as XLSX from "xlsx";
import { mutualFundsAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";

// Register Chart.js components
ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    Filler,
);

const NavChart = ({ fundId, fundName, onClose }) => {
    const { user } = useAuth();
    const [navData, setNavData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [timeRange, setTimeRange] = useState(30); // Default to 30 days
    const [useCustomRange, setUseCustomRange] = useState(false);
    const [customStartDate, setCustomStartDate] = useState("");
    const [customEndDate, setCustomEndDate] = useState("");

    // Rate limiting state for free users
    const [canDownload, setCanDownload] = useState(true);
    const [downloadCooldown, setDownloadCooldown] = useState(0);
    const [downloadError, setDownloadError] = useState("");
    const cooldownIntervalRef = useRef(null);

    // Initialize custom dates when switching to custom mode
    useEffect(() => {
        if (useCustomRange && !customStartDate && !customEndDate) {
            const today = new Date();
            const thirtyDaysAgo = new Date(today);
            thirtyDaysAgo.setDate(today.getDate() - 30);

            setCustomEndDate(today.toISOString().split("T")[0]);
            setCustomStartDate(thirtyDaysAgo.toISOString().split("T")[0]);
        }
    }, [useCustomRange]);

    // Check export limit on mount
    useEffect(() => {
        checkNavExportLimit();

        return () => {
            if (cooldownIntervalRef.current) {
                clearInterval(cooldownIntervalRef.current);
            }
        };
    }, []);

    const checkNavExportLimit = async () => {
        try {
            const response = await mutualFundsAPI.checkNavExportLimit();
            const { can_download, seconds_remaining } = response.data;
            setCanDownload(can_download);
            if (!can_download && seconds_remaining > 0) {
                startCooldownTimer(seconds_remaining);
            }
        } catch (err) {
            console.error("Failed to check NAV export limit:", err);
        }
    };

    const startCooldownTimer = (seconds) => {
        setDownloadCooldown(seconds);
        setCanDownload(false);

        if (cooldownIntervalRef.current) {
            clearInterval(cooldownIntervalRef.current);
        }

        cooldownIntervalRef.current = setInterval(() => {
            setDownloadCooldown((prev) => {
                if (prev <= 1) {
                    clearInterval(cooldownIntervalRef.current);
                    setCanDownload(true);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
    };

    const handleRateLimitedDownload = async (downloadFn) => {
        // Premium users and admins have unlimited downloads
        if (user?.is_premium || user?.is_admin) {
            downloadFn();
            return;
        }

        // Check if free user can download
        if (!canDownload) {
            setDownloadError(
                `Please wait ${downloadCooldown} seconds before downloading again.`,
            );
            return;
        }

        setDownloadError("");

        try {
            // Register the download on backend first (this also checks rate limit)
            const response = await mutualFundsAPI.registerNavDownload();

            if (response.data.success) {
                // Perform the download
                downloadFn();

                // Start cooldown for free users
                startCooldownTimer(60);
            }
        } catch (err) {
            if (err.response?.status === 429) {
                const { seconds_remaining } = err.response.data;
                startCooldownTimer(seconds_remaining);
                setDownloadError(
                    `Rate limit: Please wait ${seconds_remaining} seconds.`,
                );
            } else {
                setDownloadError(
                    "Failed to process download. Please try again.",
                );
            }
        }
    };

    useEffect(() => {
        if (fundId && !useCustomRange) {
            fetchNavHistory();
        }
    }, [fundId, timeRange, useCustomRange]);

    const fetchNavHistory = async () => {
        setLoading(true);
        setError("");
        try {
            const response = await mutualFundsAPI.getNavHistory(
                fundId,
                timeRange,
            );
            setNavData(response.data);
        } catch (err) {
            setError(err.response?.data?.error || "Failed to load NAV history");
        } finally {
            setLoading(false);
        }
    };

    const fetchCustomRangeHistory = async () => {
        if (!customStartDate || !customEndDate) {
            setError("Please select both start and end dates");
            return;
        }

        if (new Date(customStartDate) > new Date(customEndDate)) {
            setError("Start date must be before end date");
            return;
        }

        setLoading(true);
        setError("");
        try {
            const response = await mutualFundsAPI.getNavHistoryByDateRange(
                fundId,
                customStartDate,
                customEndDate,
            );
            setNavData(response.data);
        } catch (err) {
            setError(err.response?.data?.error || "Failed to load NAV history");
        } finally {
            setLoading(false);
        }
    };

    const handlePresetClick = (range) => {
        setUseCustomRange(false);
        setTimeRange(range);
    };

    const handleCustomRangeToggle = () => {
        setUseCustomRange(true);
        setTimeRange(null);
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2,
        }).format(amount);
    };

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
        });
    };

    // Generate filename based on fund name and date range
    const getFileName = () => {
        const fundNameClean = (fundName || navData?.fund?.name || "NAV_Data")
            .replace(/[^a-zA-Z0-9]/g, "_")
            .substring(0, 30);
        const startDate = navData?.nav_history?.[0]?.nav_date || "";
        const endDate =
            navData?.nav_history?.[navData.nav_history.length - 1]?.nav_date ||
            "";
        return `${fundNameClean}_${startDate}_to_${endDate}`;
    };

    // Prepare data for export
    const prepareExportData = () => {
        if (!navData?.nav_history || navData.nav_history.length === 0) {
            return [];
        }

        return navData.nav_history.map((item) => ({
            Date: item.nav_date,
            "NAV (₹)": item.nav_value,
            "Previous NAV (₹)": item.previous_nav || "-",
            "Change (₹)":
                item.change_amount !== null ? item.change_amount : "-",
            "Change (%)":
                item.change_percent !== null ? item.change_percent : "-",
        }));
    };

    // Download as CSV
    const downloadCSV = () => {
        const data = prepareExportData();
        if (data.length === 0) return;

        // Create CSV header
        const headers = Object.keys(data[0]);
        const csvContent = [
            // Add fund info as header rows
            [`Fund Name: ${fundName || navData?.fund?.name}`],
            [`Category: ${navData?.fund?.category || "-"}`],
            [`Export Date: ${new Date().toLocaleDateString("en-IN")}`],
            [`Total Records: ${data.length}`],
            [], // Empty row
            headers, // Column headers
            ...data.map((row) => headers.map((header) => row[header])),
        ]
            .map((row) => row.join(","))
            .join("\n");

        // Create and download file
        const blob = new Blob([csvContent], {
            type: "text/csv;charset=utf-8;",
        });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `${getFileName()}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
    };

    // Download as XLSX
    const downloadXLSX = () => {
        const data = prepareExportData();
        if (data.length === 0) return;

        // Create workbook
        const workbook = XLSX.utils.book_new();

        // Create summary data
        const summaryData = [
            ["NAV History Report"],
            [],
            ["Fund Name", fundName || navData?.fund?.name],
            ["Category", navData?.fund?.category || "-"],
            ["Current NAV", navData?.statistics?.current_nav || "-"],
            ["Period High", navData?.statistics?.max_nav || "-"],
            ["Period Low", navData?.statistics?.min_nav || "-"],
            [
                "Period Change (%)",
                navData?.statistics?.total_change_percent || "-",
            ],
            ["Total Records", data.length],
            ["Export Date", new Date().toLocaleDateString("en-IN")],
        ];

        // Create summary sheet
        const summarySheet = XLSX.utils.aoa_to_array
            ? XLSX.utils.aoa_to_sheet(summaryData)
            : XLSX.utils.aoa_to_sheet(summaryData);
        XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");

        // Create data sheet
        const dataSheet = XLSX.utils.json_to_sheet(data);

        // Set column widths
        dataSheet["!cols"] = [
            { wch: 12 }, // Date
            { wch: 12 }, // NAV
            { wch: 15 }, // Previous NAV
            { wch: 12 }, // Change
            { wch: 12 }, // Change %
        ];

        XLSX.utils.book_append_sheet(workbook, dataSheet, "NAV Data");

        // Download file
        XLSX.writeFile(workbook, `${getFileName()}.xlsx`);
    };

    // Prepare chart data
    const chartData = navData?.nav_history
        ? {
              labels: navData.nav_history.map((item) =>
                  formatDate(item.nav_date),
              ),
              datasets: [
                  {
                      label: "NAV",
                      data: navData.nav_history.map((item) => item.nav_value),
                      borderColor: "rgb(79, 70, 229)",
                      backgroundColor: "rgba(79, 70, 229, 0.1)",
                      borderWidth: 2,
                      fill: true,
                      tension: 0.3,
                      pointRadius: navData.nav_history.length > 30 ? 0 : 3,
                      pointHoverRadius: 5,
                      pointBackgroundColor: "rgb(79, 70, 229)",
                      pointBorderColor: "#fff",
                      pointBorderWidth: 2,
                  },
              ],
          }
        : null;

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
            mode: "index",
            intersect: false,
        },
        plugins: {
            legend: {
                display: false,
            },
            tooltip: {
                backgroundColor: "rgba(255, 255, 255, 0.95)",
                titleColor: "#111827",
                bodyColor: "#6b7280",
                borderColor: "#e5e7eb",
                borderWidth: 1,
                padding: 12,
                displayColors: false,
                callbacks: {
                    title: function (tooltipItems) {
                        const index = tooltipItems[0].dataIndex;
                        const dateStr = navData.nav_history[index].nav_date;
                        return new Date(dateStr).toLocaleDateString("en-IN", {
                            weekday: "short",
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                        });
                    },
                    label: function (context) {
                        return `NAV: ${formatCurrency(context.parsed.y)}`;
                    },
                    afterLabel: function (context) {
                        const index = context.dataIndex;
                        const item = navData.nav_history[index];
                        if (
                            item.change_percent !== null &&
                            item.change_percent !== undefined
                        ) {
                            const changeSign =
                                item.change_percent >= 0 ? "+" : "";
                            return `Change: ${changeSign}${item.change_percent.toFixed(2)}%`;
                        }
                        return "";
                    },
                },
            },
        },
        scales: {
            x: {
                grid: {
                    display: false,
                },
                ticks: {
                    maxTicksLimit: 10,
                    color: "#6b7280",
                    font: {
                        size: 11,
                    },
                },
            },
            y: {
                grid: {
                    color: "rgba(0, 0, 0, 0.05)",
                },
                ticks: {
                    color: "#6b7280",
                    font: {
                        size: 11,
                    },
                    callback: function (value) {
                        return "₹" + value.toFixed(2);
                    },
                },
            },
        },
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div
                className="modal nav-chart-modal"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="modal-header">
                    <div className="nav-chart-header-content">
                        <h2>📈 NAV Fluctuation</h2>
                        <p className="nav-chart-fund-name">
                            {fundName || navData?.fund?.name}
                        </p>
                    </div>
                    <button onClick={onClose} className="modal-close">
                        &times;
                    </button>
                </div>

                <div className="modal-body">
                    {/* Time Range Selector */}
                    <div className="time-range-selector">
                        <div className="time-range-row">
                            <span className="time-range-label">
                                Time Range:
                            </span>
                            <div className="time-range-buttons">
                                {[
                                    { value: 7, label: "1W" },
                                    { value: 30, label: "1M" },
                                    { value: 90, label: "3M" },
                                    { value: 180, label: "6M" },
                                    { value: 365, label: "1Y" },
                                ].map((range) => (
                                    <button
                                        key={range.value}
                                        onClick={() =>
                                            handlePresetClick(range.value)
                                        }
                                        className={`time-range-btn ${!useCustomRange && timeRange === range.value ? "active" : ""}`}
                                    >
                                        {range.label}
                                    </button>
                                ))}
                                <button
                                    onClick={handleCustomRangeToggle}
                                    className={`time-range-btn custom-btn ${useCustomRange ? "active" : ""}`}
                                >
                                    📅 Custom
                                </button>
                            </div>
                        </div>

                        {/* Custom Date Range Picker */}
                        {useCustomRange && (
                            <div className="custom-date-range">
                                <div className="date-range-inputs">
                                    <div className="date-input-group">
                                        <label htmlFor="start-date">
                                            From:
                                        </label>
                                        <input
                                            type="date"
                                            id="start-date"
                                            value={customStartDate}
                                            onChange={(e) =>
                                                setCustomStartDate(
                                                    e.target.value,
                                                )
                                            }
                                            max={customEndDate || undefined}
                                        />
                                    </div>
                                    <div className="date-input-group">
                                        <label htmlFor="end-date">To:</label>
                                        <input
                                            type="date"
                                            id="end-date"
                                            value={customEndDate}
                                            onChange={(e) =>
                                                setCustomEndDate(e.target.value)
                                            }
                                            min={customStartDate || undefined}
                                        />
                                    </div>
                                    <button
                                        onClick={fetchCustomRangeHistory}
                                        className="btn btn-primary btn-sm apply-dates-btn"
                                        disabled={
                                            !customStartDate ||
                                            !customEndDate ||
                                            loading
                                        }
                                    >
                                        {loading ? "Loading..." : "Apply"}
                                    </button>
                                </div>
                                {customStartDate && customEndDate && (
                                    <div className="date-range-info">
                                        📆 Selected range:{" "}
                                        {Math.ceil(
                                            (new Date(customEndDate) -
                                                new Date(customStartDate)) /
                                                (1000 * 60 * 60 * 24),
                                        ) + 1}{" "}
                                        days
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {loading ? (
                        <div className="nav-chart-loading">
                            <div className="loading-spinner"></div>
                            <p>Loading NAV history...</p>
                        </div>
                    ) : error ? (
                        <div className="nav-chart-error">
                            <p>⚠️ {error}</p>
                            <button
                                onClick={fetchNavHistory}
                                className="btn btn-primary btn-sm"
                            >
                                Retry
                            </button>
                        </div>
                    ) : navData?.nav_history?.length === 0 ? (
                        <div className="nav-chart-empty">
                            <div className="empty-icon">📊</div>
                            <h3>No NAV History Available</h3>
                            <p>
                                NAV history data is not yet available for this
                                fund.
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* Statistics Cards */}
                            {navData?.statistics && (
                                <div className="nav-stats-grid">
                                    <div className="nav-stat-card">
                                        <span className="nav-stat-label">
                                            Current NAV
                                        </span>
                                        <span className="nav-stat-value">
                                            {formatCurrency(
                                                navData.statistics.current_nav,
                                            )}
                                        </span>
                                    </div>
                                    <div className="nav-stat-card">
                                        <span className="nav-stat-label">
                                            Period High
                                        </span>
                                        <span className="nav-stat-value text-success">
                                            {formatCurrency(
                                                navData.statistics.max_nav,
                                            )}
                                        </span>
                                    </div>
                                    <div className="nav-stat-card">
                                        <span className="nav-stat-label">
                                            Period Low
                                        </span>
                                        <span className="nav-stat-value text-danger">
                                            {formatCurrency(
                                                navData.statistics.min_nav,
                                            )}
                                        </span>
                                    </div>
                                    <div className="nav-stat-card">
                                        <span className="nav-stat-label">
                                            Period Change
                                        </span>
                                        <span
                                            className={`nav-stat-value ${navData.statistics.total_change >= 0 ? "text-success" : "text-danger"}`}
                                        >
                                            {navData.statistics.total_change >=
                                            0
                                                ? "+"
                                                : ""}
                                            {
                                                navData.statistics
                                                    .total_change_percent
                                            }
                                            %
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Chart */}
                            <div className="nav-chart-container">
                                {chartData && (
                                    <Line
                                        data={chartData}
                                        options={chartOptions}
                                    />
                                )}
                            </div>

                            {/* Data Points Info */}
                            <div className="nav-chart-info">
                                <span>
                                    📅 Showing {navData.total_records} data
                                    points
                                    {navData.nav_history?.length > 0 && (
                                        <>
                                            {" "}
                                            from{" "}
                                            {new Date(
                                                navData.nav_history[0].nav_date,
                                            ).toLocaleDateString("en-IN")}{" "}
                                            to{" "}
                                            {new Date(
                                                navData.nav_history[
                                                    navData.nav_history.length -
                                                        1
                                                ].nav_date,
                                            ).toLocaleDateString("en-IN")}
                                        </>
                                    )}
                                </span>
                            </div>
                        </>
                    )}
                </div>

                <div className="modal-footer nav-chart-footer">
                    {/* Download Buttons */}
                    {navData?.nav_history?.length > 0 && (
                        <div className="download-section-wrapper">
                            <div className="download-buttons">
                                <button
                                    onClick={() =>
                                        handleRateLimitedDownload(downloadCSV)
                                    }
                                    className={`btn btn-outline download-btn ${!canDownload && !user?.is_premium && !user?.is_admin ? "disabled" : ""}`}
                                    disabled={
                                        !canDownload &&
                                        !user?.is_premium &&
                                        !user?.is_admin
                                    }
                                    title="Download NAV data as CSV"
                                >
                                    {!canDownload &&
                                    !user?.is_premium &&
                                    !user?.is_admin
                                        ? `⏳ ${downloadCooldown}s`
                                        : "📄 CSV"}
                                </button>
                                <button
                                    onClick={() =>
                                        handleRateLimitedDownload(downloadXLSX)
                                    }
                                    className={`btn btn-outline download-btn ${!canDownload && !user?.is_premium && !user?.is_admin ? "disabled" : ""}`}
                                    disabled={
                                        !canDownload &&
                                        !user?.is_premium &&
                                        !user?.is_admin
                                    }
                                    title="Download NAV data as Excel"
                                >
                                    {!canDownload &&
                                    !user?.is_premium &&
                                    !user?.is_admin
                                        ? `⏳ ${downloadCooldown}s`
                                        : "📊 Excel"}
                                </button>
                            </div>
                            {!user?.is_premium && !user?.is_admin && (
                                <div className="download-limit-info">
                                    {downloadError ? (
                                        <span className="download-error">
                                            {downloadError}
                                        </span>
                                    ) : !canDownload ? (
                                        <span className="cooldown-info">
                                            ⏳ Next download in{" "}
                                            <strong>{downloadCooldown}s</strong>
                                            .{" "}
                                            <Link
                                                to="/subscription"
                                                onClick={onClose}
                                            >
                                                Upgrade
                                            </Link>{" "}
                                            for unlimited.
                                        </span>
                                    ) : (
                                        <span className="limit-hint">
                                            Free: 1 download/min.{" "}
                                            <Link
                                                to="/subscription"
                                                onClick={onClose}
                                            >
                                                Upgrade
                                            </Link>{" "}
                                            for unlimited.
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                    <button onClick={onClose} className="btn btn-secondary">
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

export default NavChart;
