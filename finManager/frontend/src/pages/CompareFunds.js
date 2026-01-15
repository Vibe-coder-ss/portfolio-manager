import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
} from "chart.js";
import { Line, Bar } from "react-chartjs-2";
import { mutualFundsAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";

// Register Chart.js components
ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
);

const CompareFunds = () => {
    const { user } = useAuth();
    const [funds, setFunds] = useState([]);
    const [loading, setLoading] = useState(true);
    const [comparing, setComparing] = useState(false);
    const [error, setError] = useState("");
    const comparisonRef = useRef(null);

    // Selected funds
    const [fund1, setFund1] = useState("");
    const [fund2, setFund2] = useState("");

    // Date range
    const [timeRange, setTimeRange] = useState(180); // Default 6 months for better SIP comparison
    const [useCustomRange, setUseCustomRange] = useState(false);
    const [customStartDate, setCustomStartDate] = useState("");
    const [customEndDate, setCustomEndDate] = useState("");

    // Investment mode: 'lumpsum' or 'sip'
    const [investmentMode, setInvestmentMode] = useState("lumpsum");

    // Investment amount inputs
    const [investmentAmount, setInvestmentAmount] = useState("100000");

    // Comparison data
    const [comparisonData, setComparisonData] = useState(null);
    const [investmentReturns, setInvestmentReturns] = useState(null);

    useEffect(() => {
        fetchFunds();
    }, []);

    const fetchFunds = async () => {
        try {
            const response = await mutualFundsAPI.getAll();
            setFunds(response.data.mutual_funds);
        } catch (err) {
            setError("Failed to load mutual funds");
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
        if (!customStartDate || !customEndDate) {
            const today = new Date();
            const sixMonthsAgo = new Date(today);
            sixMonthsAgo.setMonth(today.getMonth() - 6);
            setCustomEndDate(today.toISOString().split("T")[0]);
            setCustomStartDate(sixMonthsAgo.toISOString().split("T")[0]);
        }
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

    // Calculate Lumpsum returns
    const calculateLumpsumReturns = (navHistory, amount) => {
        if (!navHistory || navHistory.length < 2) return null;

        const firstNav = navHistory[0].nav_value;
        const lastNav = navHistory[navHistory.length - 1].nav_value;
        const unitsPurchased = amount / firstNav;
        const currentValue = unitsPurchased * lastNav;
        const returns = currentValue - amount;
        const returnsPercent = ((currentValue - amount) / amount) * 100;

        return {
            investmentAmount: amount,
            unitsPurchased,
            purchaseNav: firstNav,
            currentNav: lastNav,
            currentValue,
            returns,
            returnsPercent,
        };
    };

    // Calculate SIP returns
    const calculateSIPReturns = (navHistory, monthlyAmount) => {
        if (!navHistory || navHistory.length < 2) return null;

        // Group NAV history by month to simulate monthly SIP
        const monthlyNavs = {};
        navHistory.forEach((item) => {
            const monthKey = item.nav_date.substring(0, 7); // YYYY-MM
            if (!monthlyNavs[monthKey]) {
                monthlyNavs[monthKey] = item.nav_value; // First NAV of the month
            }
        });

        const months = Object.keys(monthlyNavs).sort();
        if (months.length < 1) return null;

        let totalUnits = 0;
        let totalInvested = 0;

        months.forEach((month) => {
            const nav = monthlyNavs[month];
            const units = monthlyAmount / nav;
            totalUnits += units;
            totalInvested += monthlyAmount;
        });

        const lastNav = navHistory[navHistory.length - 1].nav_value;
        const currentValue = totalUnits * lastNav;
        const returns = currentValue - totalInvested;
        const returnsPercent =
            ((currentValue - totalInvested) / totalInvested) * 100;

        return {
            monthlyAmount,
            totalInvested,
            totalUnits,
            numberOfInstallments: months.length,
            currentNav: lastNav,
            currentValue,
            returns,
            returnsPercent,
        };
    };

    const handleCompare = async () => {
        if (!fund1 || !fund2) {
            setError("Please select two funds to compare");
            return;
        }

        if (fund1 === fund2) {
            setError("Please select two different funds");
            return;
        }

        const amount = parseFloat(investmentAmount) || 0;

        if (amount <= 0) {
            setError(
                `Please enter a valid ${investmentMode === "lumpsum" ? "Lumpsum" : "Monthly SIP"} amount`,
            );
            return;
        }

        setComparing(true);
        setError("");
        setComparisonData(null);
        setInvestmentReturns(null);

        try {
            let response1, response2;

            if (useCustomRange && customStartDate && customEndDate) {
                [response1, response2] = await Promise.all([
                    mutualFundsAPI.getNavHistoryByDateRange(
                        fund1,
                        customStartDate,
                        customEndDate,
                    ),
                    mutualFundsAPI.getNavHistoryByDateRange(
                        fund2,
                        customStartDate,
                        customEndDate,
                    ),
                ]);
            } else {
                [response1, response2] = await Promise.all([
                    mutualFundsAPI.getNavHistory(fund1, timeRange),
                    mutualFundsAPI.getNavHistory(fund2, timeRange),
                ]);
            }

            const data = {
                fund1: response1.data,
                fund2: response2.data,
            };

            setComparisonData(data);

            // Calculate investment returns based on selected mode
            const returns = {
                fund1:
                    investmentMode === "lumpsum"
                        ? calculateLumpsumReturns(
                              data.fund1.nav_history,
                              amount,
                          )
                        : calculateSIPReturns(data.fund1.nav_history, amount),
                fund2:
                    investmentMode === "lumpsum"
                        ? calculateLumpsumReturns(
                              data.fund2.nav_history,
                              amount,
                          )
                        : calculateSIPReturns(data.fund2.nav_history, amount),
            };

            setInvestmentReturns(returns);
        } catch (err) {
            setError("Failed to fetch comparison data");
        } finally {
            setComparing(false);
        }
    };

    // Generate PDF Report
    const downloadPDF = () => {
        if (!comparisonData || !investmentReturns) return;

        const fund1Name = comparisonData.fund1.fund?.name || "Fund 1";
        const fund2Name = comparisonData.fund2.fund?.name || "Fund 2";
        const dateRange = useCustomRange
            ? `${customStartDate} to ${customEndDate}`
            : `Last ${timeRange} days`;
        const amount = parseFloat(investmentAmount) || 0;
        const isLumpsum = investmentMode === "lumpsum";

        const printContent = `
<!DOCTYPE html>
<html>
<head>
    <title>Mutual Fund Comparison Report - FinManager</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; color: #333; line-height: 1.6; }
        .report-header { text-align: center; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 3px solid #4f46e5; }
        .report-header h1 { color: #4f46e5; font-size: 28px; margin-bottom: 5px; }
        .report-header .subtitle { color: #6b7280; font-size: 14px; }
        .meta-info { background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 30px; display: flex; flex-wrap: wrap; gap: 20px; }
        .meta-item { flex: 1; min-width: 200px; }
        .meta-item label { font-size: 12px; color: #6b7280; display: block; margin-bottom: 4px; }
        .meta-item value { font-weight: 600; color: #1f2937; }
        h2 { color: #1f2937; font-size: 18px; margin: 30px 0 15px 0; padding-bottom: 8px; border-bottom: 2px solid #e5e7eb; }
        .comparison-table { width: 100%; border-collapse: collapse; margin: 15px 0 25px 0; }
        .comparison-table th, .comparison-table td { padding: 12px 15px; text-align: left; border: 1px solid #e5e7eb; }
        .comparison-table th { background: #f9fafb; font-weight: 600; color: #374151; }
        .comparison-table th.fund1 { color: #4f46e5; }
        .comparison-table th.fund2 { color: #10b981; }
        .positive { color: #10b981; font-weight: 600; }
        .negative { color: #ef4444; font-weight: 600; }
        .winner-box { background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); padding: 15px 20px; border-radius: 8px; text-align: center; margin: 20px 0; font-weight: 600; }
        .winner-box .trophy { font-size: 20px; margin-right: 8px; }
        .section { page-break-inside: avoid; margin-bottom: 30px; }
        .summary-grid { display: flex; gap: 20px; margin: 20px 0; }
        .summary-card { flex: 1; background: #f9fafb; padding: 20px; border-radius: 8px; text-align: center; }
        .summary-card .label { font-size: 12px; color: #6b7280; margin-bottom: 5px; }
        .summary-card .value { font-size: 24px; font-weight: 700; }
        .summary-card.fund1 .value { color: #4f46e5; }
        .summary-card.fund2 .value { color: #10b981; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 11px; color: #6b7280; text-align: center; }
        .footer p { margin: 5px 0; }
        .mode-badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; margin-left: 10px; }
        .mode-badge.lumpsum { background: #ede9fe; color: #4f46e5; }
        .mode-badge.sip { background: #d1fae5; color: #10b981; }
        @media print { body { padding: 20px; } }
    </style>
</head>
<body>
    <div class="report-header">
        <h1>📊 Mutual Fund Comparison Report</h1>
        <p class="subtitle">Generated by FinManager <span class="mode-badge ${isLumpsum ? "lumpsum" : "sip"}">${isLumpsum ? "💰 Lumpsum" : "📅 SIP"} Comparison</span></p>
    </div>

    <div class="meta-info">
        <div class="meta-item">
            <label>Report Generated</label>
            <value>${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</value>
        </div>
        <div class="meta-item">
            <label>Analysis Period</label>
            <value>${dateRange}</value>
        </div>
        <div class="meta-item">
            <label>Investment Type</label>
            <value>${isLumpsum ? "Lumpsum" : "Monthly SIP"}</value>
        </div>
        <div class="meta-item">
            <label>${isLumpsum ? "Investment Amount" : "Monthly SIP Amount"}</label>
            <value>${formatCurrency(amount)}</value>
        </div>
    </div>

    <div class="section">
        <h2>📈 Fund Performance Overview</h2>
        <table class="comparison-table">
            <tr>
                <th style="width: 30%">Metric</th>
                <th class="fund1" style="width: 35%">${fund1Name}</th>
                <th class="fund2" style="width: 35%">${fund2Name}</th>
            </tr>
            <tr>
                <td>Category</td>
                <td>${comparisonData.fund1.fund?.category || "-"}</td>
                <td>${comparisonData.fund2.fund?.category || "-"}</td>
            </tr>
            <tr>
                <td>Current NAV</td>
                <td>${formatCurrency(comparisonData.fund1.statistics?.current_nav)}</td>
                <td>${formatCurrency(comparisonData.fund2.statistics?.current_nav)}</td>
            </tr>
            <tr>
                <td>Period High</td>
                <td>${formatCurrency(comparisonData.fund1.statistics?.max_nav)}</td>
                <td>${formatCurrency(comparisonData.fund2.statistics?.max_nav)}</td>
            </tr>
            <tr>
                <td>Period Low</td>
                <td>${formatCurrency(comparisonData.fund1.statistics?.min_nav)}</td>
                <td>${formatCurrency(comparisonData.fund2.statistics?.min_nav)}</td>
            </tr>
            <tr>
                <td>NAV Change (%)</td>
                <td class="${comparisonData.fund1.statistics?.total_change >= 0 ? "positive" : "negative"}">${comparisonData.fund1.statistics?.total_change >= 0 ? "+" : ""}${comparisonData.fund1.statistics?.total_change_percent}%</td>
                <td class="${comparisonData.fund2.statistics?.total_change >= 0 ? "positive" : "negative"}">${comparisonData.fund2.statistics?.total_change >= 0 ? "+" : ""}${comparisonData.fund2.statistics?.total_change_percent}%</td>
            </tr>
        </table>
    </div>

    ${
        isLumpsum && investmentReturns.fund1 && investmentReturns.fund2
            ? `
    <div class="section">
        <h2>💰 Lumpsum Investment Analysis</h2>
        <p style="color: #6b7280; margin-bottom: 15px;">If you had invested ${formatCurrency(amount)} as a lumpsum at the start of the period:</p>

        <table class="comparison-table">
            <tr>
                <th>Metric</th>
                <th class="fund1">${fund1Name}</th>
                <th class="fund2">${fund2Name}</th>
            </tr>
            <tr>
                <td>Investment Amount</td>
                <td>${formatCurrency(investmentReturns.fund1.investmentAmount)}</td>
                <td>${formatCurrency(investmentReturns.fund2.investmentAmount)}</td>
            </tr>
            <tr>
                <td>Purchase NAV</td>
                <td>${formatCurrency(investmentReturns.fund1.purchaseNav)}</td>
                <td>${formatCurrency(investmentReturns.fund2.purchaseNav)}</td>
            </tr>
            <tr>
                <td>Units Allotted</td>
                <td>${investmentReturns.fund1.unitsPurchased.toFixed(4)}</td>
                <td>${investmentReturns.fund2.unitsPurchased.toFixed(4)}</td>
            </tr>
            <tr>
                <td>Current Value</td>
                <td><strong>${formatCurrency(investmentReturns.fund1.currentValue)}</strong></td>
                <td><strong>${formatCurrency(investmentReturns.fund2.currentValue)}</strong></td>
            </tr>
            <tr>
                <td>Absolute Returns</td>
                <td class="${investmentReturns.fund1.returns >= 0 ? "positive" : "negative"}">${formatCurrency(investmentReturns.fund1.returns)}</td>
                <td class="${investmentReturns.fund2.returns >= 0 ? "positive" : "negative"}">${formatCurrency(investmentReturns.fund2.returns)}</td>
            </tr>
            <tr>
                <td>Returns (%)</td>
                <td class="${investmentReturns.fund1.returnsPercent >= 0 ? "positive" : "negative"}">${investmentReturns.fund1.returnsPercent >= 0 ? "+" : ""}${investmentReturns.fund1.returnsPercent.toFixed(2)}%</td>
                <td class="${investmentReturns.fund2.returnsPercent >= 0 ? "positive" : "negative"}">${investmentReturns.fund2.returnsPercent >= 0 ? "+" : ""}${investmentReturns.fund2.returnsPercent.toFixed(2)}%</td>
            </tr>
        </table>

        ${
            investmentReturns.fund1.returnsPercent !==
            investmentReturns.fund2.returnsPercent
                ? `
        <div class="winner-box">
            <span class="trophy">🏆</span>
            Winner: <strong>${investmentReturns.fund1.returnsPercent > investmentReturns.fund2.returnsPercent ? fund1Name : fund2Name}</strong>
            with ${Math.abs(investmentReturns.fund1.returnsPercent - investmentReturns.fund2.returnsPercent).toFixed(2)}% higher returns
            (Extra profit: ${formatCurrency(Math.abs(investmentReturns.fund1.currentValue - investmentReturns.fund2.currentValue))})
        </div>`
                : ""
        }
    </div>`
            : ""
    }

    ${
        !isLumpsum && investmentReturns.fund1 && investmentReturns.fund2
            ? `
    <div class="section">
        <h2>📅 SIP Investment Analysis</h2>
        <p style="color: #6b7280; margin-bottom: 15px;">If you had invested ${formatCurrency(amount)} monthly via SIP throughout the period:</p>

        <table class="comparison-table">
            <tr>
                <th>Metric</th>
                <th class="fund1">${fund1Name}</th>
                <th class="fund2">${fund2Name}</th>
            </tr>
            <tr>
                <td>Monthly SIP Amount</td>
                <td>${formatCurrency(investmentReturns.fund1.monthlyAmount)}</td>
                <td>${formatCurrency(investmentReturns.fund2.monthlyAmount)}</td>
            </tr>
            <tr>
                <td>Number of Installments</td>
                <td>${investmentReturns.fund1.numberOfInstallments} months</td>
                <td>${investmentReturns.fund2.numberOfInstallments} months</td>
            </tr>
            <tr>
                <td>Total Invested</td>
                <td>${formatCurrency(investmentReturns.fund1.totalInvested)}</td>
                <td>${formatCurrency(investmentReturns.fund2.totalInvested)}</td>
            </tr>
            <tr>
                <td>Total Units Accumulated</td>
                <td>${investmentReturns.fund1.totalUnits.toFixed(4)}</td>
                <td>${investmentReturns.fund2.totalUnits.toFixed(4)}</td>
            </tr>
            <tr>
                <td>Current Value</td>
                <td><strong>${formatCurrency(investmentReturns.fund1.currentValue)}</strong></td>
                <td><strong>${formatCurrency(investmentReturns.fund2.currentValue)}</strong></td>
            </tr>
            <tr>
                <td>Absolute Returns</td>
                <td class="${investmentReturns.fund1.returns >= 0 ? "positive" : "negative"}">${formatCurrency(investmentReturns.fund1.returns)}</td>
                <td class="${investmentReturns.fund2.returns >= 0 ? "positive" : "negative"}">${formatCurrency(investmentReturns.fund2.returns)}</td>
            </tr>
            <tr>
                <td>Returns (%)</td>
                <td class="${investmentReturns.fund1.returnsPercent >= 0 ? "positive" : "negative"}">${investmentReturns.fund1.returnsPercent >= 0 ? "+" : ""}${investmentReturns.fund1.returnsPercent.toFixed(2)}%</td>
                <td class="${investmentReturns.fund2.returnsPercent >= 0 ? "positive" : "negative"}">${investmentReturns.fund2.returnsPercent >= 0 ? "+" : ""}${investmentReturns.fund2.returnsPercent.toFixed(2)}%</td>
            </tr>
        </table>

        ${
            investmentReturns.fund1.returnsPercent !==
            investmentReturns.fund2.returnsPercent
                ? `
        <div class="winner-box">
            <span class="trophy">🏆</span>
            Winner: <strong>${investmentReturns.fund1.returnsPercent > investmentReturns.fund2.returnsPercent ? fund1Name : fund2Name}</strong>
            with ${Math.abs(investmentReturns.fund1.returnsPercent - investmentReturns.fund2.returnsPercent).toFixed(2)}% higher returns
            (Extra profit: ${formatCurrency(Math.abs(investmentReturns.fund1.currentValue - investmentReturns.fund2.currentValue))})
        </div>`
                : ""
        }
    </div>`
            : ""
    }

    <div class="footer">
        <p><strong>Disclaimer:</strong> This report is generated for informational purposes only. Past performance does not guarantee future results.</p>
        <p>Please consult a qualified financial advisor before making any investment decisions.</p>
        <p>Report generated by FinManager on ${new Date().toLocaleString("en-IN")}</p>
    </div>
</body>
</html>`;

        const printWindow = window.open("", "_blank");
        printWindow.document.write(printContent);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
            printWindow.print();
        }, 300);
    };

    // Prepare chart data
    const getChartData = () => {
        if (!comparisonData) return null;

        const { fund1: data1, fund2: data2 } = comparisonData;

        // Normalize NAV values to percentage change from first value
        const normalizeData = (history) => {
            if (!history || history.length === 0) return [];
            const firstValue = history[0].nav_value;
            return history.map((item) => ({
                date: item.nav_date,
                value: ((item.nav_value - firstValue) / firstValue) * 100,
                nav: item.nav_value,
            }));
        };

        const normalized1 = normalizeData(data1.nav_history);
        const normalized2 = normalizeData(data2.nav_history);

        // Get all unique dates
        const allDates = [
            ...new Set([
                ...normalized1.map((d) => d.date),
                ...normalized2.map((d) => d.date),
            ]),
        ].sort();

        return {
            labels: allDates.map((d) => formatDate(d)),
            datasets: [
                {
                    label: data1.fund?.name || "Fund 1",
                    data: allDates.map((date) => {
                        const point = normalized1.find((d) => d.date === date);
                        return point ? point.value : null;
                    }),
                    borderColor: "rgb(79, 70, 229)",
                    backgroundColor: "rgba(79, 70, 229, 0.1)",
                    borderWidth: 2,
                    tension: 0.3,
                    pointRadius: allDates.length > 30 ? 0 : 3,
                    pointHoverRadius: 5,
                },
                {
                    label: data2.fund?.name || "Fund 2",
                    data: allDates.map((date) => {
                        const point = normalized2.find((d) => d.date === date);
                        return point ? point.value : null;
                    }),
                    borderColor: "rgb(16, 185, 129)",
                    backgroundColor: "rgba(16, 185, 129, 0.1)",
                    borderWidth: 2,
                    tension: 0.3,
                    pointRadius: allDates.length > 30 ? 0 : 3,
                    pointHoverRadius: 5,
                },
            ],
        };
    };

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
            mode: "index",
            intersect: false,
        },
        plugins: {
            legend: {
                position: "top",
            },
            tooltip: {
                backgroundColor: "rgba(255, 255, 255, 0.95)",
                titleColor: "#111827",
                bodyColor: "#6b7280",
                borderColor: "#e5e7eb",
                borderWidth: 1,
                padding: 12,
                callbacks: {
                    label: function (context) {
                        const value = context.parsed.y;
                        if (value === null) return null;
                        return `${context.dataset.label}: ${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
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
                },
            },
            y: {
                grid: {
                    color: "rgba(0, 0, 0, 0.05)",
                },
                ticks: {
                    callback: function (value) {
                        return value.toFixed(1) + "%";
                    },
                },
            },
        },
    };

    // Premium-only feature check
    if (!user?.is_premium && !user?.is_admin) {
        return (
            <div className="compare-funds-container">
                <div className="premium-required-card">
                    <div className="premium-required-icon">🔒</div>
                    <h2>Premium Feature</h2>
                    <p>
                        Compare Mutual Fund Performance is a premium feature.
                        Upgrade to Premium to unlock detailed fund comparisons
                        and make better investment decisions.
                    </p>
                    <div className="premium-features-list">
                        <h4>With this feature you can:</h4>
                        <ul>
                            <li>📊 Compare any 2 mutual funds side by side</li>
                            <li>📈 View performance over custom date ranges</li>
                            <li>
                                💰 Compare Lumpsum vs SIP investment returns
                            </li>
                            <li>📄 Download detailed PDF comparison report</li>
                            <li>🎯 Make data-driven investment decisions</li>
                        </ul>
                    </div>
                    <Link to="/subscription" className="btn btn-primary btn-lg">
                        💎 Upgrade to Premium
                    </Link>
                </div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="loading-container">
                <div className="loading-spinner"></div>
                <p>Loading funds...</p>
            </div>
        );
    }

    const chartData = getChartData();

    return (
        <div className="compare-funds-container">
            <div className="compare-funds-header">
                <h1>📊 Compare Mutual Funds</h1>
                <p>Select two funds and compare their performance over time</p>
            </div>

            {error && <div className="alert alert-error">{error}</div>}

            {/* Fund Selection */}
            <div className="compare-selection-card">
                <div className="fund-selectors">
                    <div className="fund-selector">
                        <label>Select First Fund</label>
                        <select
                            value={fund1}
                            onChange={(e) => setFund1(e.target.value)}
                            className="fund-select"
                        >
                            <option value="">-- Select Fund --</option>
                            {funds.map((fund) => (
                                <option key={fund.id} value={fund.id}>
                                    {fund.name} ({fund.category})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="vs-divider">VS</div>

                    <div className="fund-selector">
                        <label>Select Second Fund</label>
                        <select
                            value={fund2}
                            onChange={(e) => setFund2(e.target.value)}
                            className="fund-select"
                        >
                            <option value="">-- Select Fund --</option>
                            {funds.map((fund) => (
                                <option key={fund.id} value={fund.id}>
                                    {fund.name} ({fund.category})
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Investment Mode Selector */}
                <div className="investment-mode-section">
                    <h4>📊 Investment Type</h4>
                    <div className="investment-mode-toggle">
                        <button
                            className={`mode-btn ${investmentMode === "lumpsum" ? "active" : ""}`}
                            onClick={() => {
                                setInvestmentMode("lumpsum");
                                setInvestmentAmount("100000");
                                setInvestmentReturns(null); // Clear old results when mode changes
                            }}
                        >
                            <span className="mode-icon">💰</span>
                            <span className="mode-label">Lumpsum</span>
                            <span className="mode-desc">
                                One-time investment
                            </span>
                        </button>
                        <button
                            className={`mode-btn ${investmentMode === "sip" ? "active" : ""}`}
                            onClick={() => {
                                setInvestmentMode("sip");
                                setInvestmentAmount("10000");
                                setInvestmentReturns(null); // Clear old results when mode changes
                            }}
                        >
                            <span className="mode-icon">📅</span>
                            <span className="mode-label">Monthly SIP</span>
                            <span className="mode-desc">
                                Systematic Investment
                            </span>
                        </button>
                    </div>
                </div>

                {/* Investment Amount Input */}
                <div className="investment-amount-section">
                    <h4>
                        {investmentMode === "lumpsum"
                            ? "💵 Lumpsum Amount"
                            : "📆 Monthly SIP Amount"}
                    </h4>
                    <div className="investment-amount-input">
                        <span className="currency-prefix">₹</span>
                        <input
                            type="number"
                            value={investmentAmount}
                            onChange={(e) =>
                                setInvestmentAmount(e.target.value)
                            }
                            placeholder={
                                investmentMode === "lumpsum"
                                    ? "e.g., 100000"
                                    : "e.g., 10000"
                            }
                            min="0"
                        />
                    </div>
                    <p className="amount-hint">
                        {investmentMode === "lumpsum"
                            ? "Enter the one-time investment amount to compare returns"
                            : "Enter the monthly SIP amount to compare returns over the period"}
                    </p>
                </div>

                {/* Time Range Selector */}
                <div className="time-range-section">
                    <label>Time Range:</label>
                    <div className="time-range-buttons">
                        {[
                            { value: 30, label: "1M" },
                            { value: 90, label: "3M" },
                            { value: 180, label: "6M" },
                            { value: 365, label: "1Y" },
                        ].map((range) => (
                            <button
                                key={range.value}
                                onClick={() => handlePresetClick(range.value)}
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

                    {useCustomRange && (
                        <div className="custom-date-inputs">
                            <div className="date-input-group">
                                <label>From:</label>
                                <input
                                    type="date"
                                    value={customStartDate}
                                    onChange={(e) =>
                                        setCustomStartDate(e.target.value)
                                    }
                                    max={customEndDate || undefined}
                                />
                            </div>
                            <div className="date-input-group">
                                <label>To:</label>
                                <input
                                    type="date"
                                    value={customEndDate}
                                    onChange={(e) =>
                                        setCustomEndDate(e.target.value)
                                    }
                                    min={customStartDate || undefined}
                                />
                            </div>
                        </div>
                    )}
                </div>

                <button
                    onClick={handleCompare}
                    className="btn btn-primary compare-btn"
                    disabled={!fund1 || !fund2 || comparing}
                >
                    {comparing ? "Comparing..." : "🔍 Compare Funds"}
                </button>
            </div>

            {/* Comparison Results */}
            {comparisonData && (
                <div className="comparison-results">
                    {/* Stats Comparison */}
                    <div className="comparison-stats">
                        <div className="stat-column fund1-stats">
                            <h3 style={{ color: "rgb(79, 70, 229)" }}>
                                {comparisonData.fund1.fund?.name}
                            </h3>
                            <span className="category-badge">
                                {comparisonData.fund1.fund?.category}
                            </span>
                            <div className="stat-items">
                                <div className="stat-item">
                                    <span className="stat-label">
                                        Current NAV
                                    </span>
                                    <span className="stat-value">
                                        {formatCurrency(
                                            comparisonData.fund1.statistics
                                                ?.current_nav,
                                        )}
                                    </span>
                                </div>
                                <div className="stat-item">
                                    <span className="stat-label">
                                        Period High
                                    </span>
                                    <span className="stat-value text-success">
                                        {formatCurrency(
                                            comparisonData.fund1.statistics
                                                ?.max_nav,
                                        )}
                                    </span>
                                </div>
                                <div className="stat-item">
                                    <span className="stat-label">
                                        Period Low
                                    </span>
                                    <span className="stat-value text-danger">
                                        {formatCurrency(
                                            comparisonData.fund1.statistics
                                                ?.min_nav,
                                        )}
                                    </span>
                                </div>
                                <div className="stat-item">
                                    <span className="stat-label">
                                        Period Change
                                    </span>
                                    <span
                                        className={`stat-value ${comparisonData.fund1.statistics?.total_change >= 0 ? "text-success" : "text-danger"}`}
                                    >
                                        {comparisonData.fund1.statistics
                                            ?.total_change >= 0
                                            ? "+"
                                            : ""}
                                        {
                                            comparisonData.fund1.statistics
                                                ?.total_change_percent
                                        }
                                        %
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="vs-badge">VS</div>

                        <div className="stat-column fund2-stats">
                            <h3 style={{ color: "rgb(16, 185, 129)" }}>
                                {comparisonData.fund2.fund?.name}
                            </h3>
                            <span className="category-badge">
                                {comparisonData.fund2.fund?.category}
                            </span>
                            <div className="stat-items">
                                <div className="stat-item">
                                    <span className="stat-label">
                                        Current NAV
                                    </span>
                                    <span className="stat-value">
                                        {formatCurrency(
                                            comparisonData.fund2.statistics
                                                ?.current_nav,
                                        )}
                                    </span>
                                </div>
                                <div className="stat-item">
                                    <span className="stat-label">
                                        Period High
                                    </span>
                                    <span className="stat-value text-success">
                                        {formatCurrency(
                                            comparisonData.fund2.statistics
                                                ?.max_nav,
                                        )}
                                    </span>
                                </div>
                                <div className="stat-item">
                                    <span className="stat-label">
                                        Period Low
                                    </span>
                                    <span className="stat-value text-danger">
                                        {formatCurrency(
                                            comparisonData.fund2.statistics
                                                ?.min_nav,
                                        )}
                                    </span>
                                </div>
                                <div className="stat-item">
                                    <span className="stat-label">
                                        Period Change
                                    </span>
                                    <span
                                        className={`stat-value ${comparisonData.fund2.statistics?.total_change >= 0 ? "text-success" : "text-danger"}`}
                                    >
                                        {comparisonData.fund2.statistics
                                            ?.total_change >= 0
                                            ? "+"
                                            : ""}
                                        {
                                            comparisonData.fund2.statistics
                                                ?.total_change_percent
                                        }
                                        %
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Winner Banner */}
                    {comparisonData.fund1.statistics &&
                        comparisonData.fund2.statistics && (
                            <div className="winner-banner">
                                {comparisonData.fund1.statistics
                                    .total_change_percent >
                                comparisonData.fund2.statistics
                                    .total_change_percent ? (
                                    <span style={{ color: "rgb(79, 70, 229)" }}>
                                        🏆 {comparisonData.fund1.fund?.name}{" "}
                                        outperformed by{" "}
                                        {(
                                            comparisonData.fund1.statistics
                                                .total_change_percent -
                                            comparisonData.fund2.statistics
                                                .total_change_percent
                                        ).toFixed(2)}
                                        %
                                    </span>
                                ) : comparisonData.fund2.statistics
                                      .total_change_percent >
                                  comparisonData.fund1.statistics
                                      .total_change_percent ? (
                                    <span
                                        style={{ color: "rgb(16, 185, 129)" }}
                                    >
                                        🏆 {comparisonData.fund2.fund?.name}{" "}
                                        outperformed by{" "}
                                        {(
                                            comparisonData.fund2.statistics
                                                .total_change_percent -
                                            comparisonData.fund1.statistics
                                                .total_change_percent
                                        ).toFixed(2)}
                                        %
                                    </span>
                                ) : (
                                    <span>Both funds performed equally</span>
                                )}
                            </div>
                        )}

                    {/* Investment Returns - Based on selected mode */}
                    {investmentReturns?.fund1 &&
                        investmentReturns?.fund2 &&
                        typeof investmentReturns.fund1.returnsPercent ===
                            "number" &&
                        typeof investmentReturns.fund2.returnsPercent ===
                            "number" && (
                            <div className="investment-returns-section">
                                <h3>
                                    {investmentMode === "lumpsum"
                                        ? "💰 Lumpsum"
                                        : "📅 SIP"}{" "}
                                    Investment Returns
                                </h3>
                                <p className="section-subtitle">
                                    {investmentMode === "lumpsum"
                                        ? `If you had invested ${formatCurrency(parseFloat(investmentAmount))} as a lumpsum at the start:`
                                        : `If you had invested ${formatCurrency(parseFloat(investmentAmount))} monthly via SIP:`}
                                </p>
                                <div className="returns-comparison">
                                    {/* Fund 1 Returns */}
                                    <div className="returns-card fund1-returns">
                                        <h4
                                            style={{
                                                color: "rgb(79, 70, 229)",
                                            }}
                                        >
                                            {comparisonData.fund1.fund?.name}
                                        </h4>
                                        <div className="returns-details">
                                            {investmentMode === "lumpsum" ? (
                                                <>
                                                    <div className="return-row">
                                                        <span>Invested</span>
                                                        <span>
                                                            {formatCurrency(
                                                                investmentReturns
                                                                    .fund1
                                                                    .investmentAmount ||
                                                                    0,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="return-row">
                                                        <span>
                                                            Purchase NAV
                                                        </span>
                                                        <span>
                                                            {formatCurrency(
                                                                investmentReturns
                                                                    .fund1
                                                                    .purchaseNav ||
                                                                    0,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="return-row">
                                                        <span>Units</span>
                                                        <span>
                                                            {(
                                                                investmentReturns
                                                                    .fund1
                                                                    .unitsPurchased ||
                                                                0
                                                            ).toFixed(4)}
                                                        </span>
                                                    </div>
                                                </>
                                            ) : (
                                                <>
                                                    <div className="return-row">
                                                        <span>Monthly SIP</span>
                                                        <span>
                                                            {formatCurrency(
                                                                investmentReturns
                                                                    .fund1
                                                                    .monthlyAmount ||
                                                                    0,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="return-row">
                                                        <span>
                                                            Installments
                                                        </span>
                                                        <span>
                                                            {investmentReturns
                                                                .fund1
                                                                .numberOfInstallments ||
                                                                0}{" "}
                                                            months
                                                        </span>
                                                    </div>
                                                    <div className="return-row">
                                                        <span>
                                                            Total Invested
                                                        </span>
                                                        <span>
                                                            {formatCurrency(
                                                                investmentReturns
                                                                    .fund1
                                                                    .totalInvested ||
                                                                    0,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="return-row">
                                                        <span>Units</span>
                                                        <span>
                                                            {(
                                                                investmentReturns
                                                                    .fund1
                                                                    .totalUnits ||
                                                                0
                                                            ).toFixed(4)}
                                                        </span>
                                                    </div>
                                                </>
                                            )}
                                            <div className="return-row">
                                                <span>Current Value</span>
                                                <span className="highlight">
                                                    {formatCurrency(
                                                        investmentReturns.fund1
                                                            .currentValue || 0,
                                                    )}
                                                </span>
                                            </div>
                                            <div className="return-row total">
                                                <span>Returns</span>
                                                <span
                                                    className={
                                                        (investmentReturns.fund1
                                                            .returns || 0) >= 0
                                                            ? "text-success"
                                                            : "text-danger"
                                                    }
                                                >
                                                    {formatCurrency(
                                                        investmentReturns.fund1
                                                            .returns || 0,
                                                    )}{" "}
                                                    (
                                                    {(investmentReturns.fund1
                                                        .returnsPercent || 0) >=
                                                    0
                                                        ? "+"
                                                        : ""}
                                                    {(
                                                        investmentReturns.fund1
                                                            .returnsPercent || 0
                                                    ).toFixed(2)}
                                                    %)
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Fund 2 Returns */}
                                    <div className="returns-card fund2-returns">
                                        <h4
                                            style={{
                                                color: "rgb(16, 185, 129)",
                                            }}
                                        >
                                            {comparisonData.fund2.fund?.name}
                                        </h4>
                                        <div className="returns-details">
                                            {investmentMode === "lumpsum" ? (
                                                <>
                                                    <div className="return-row">
                                                        <span>Invested</span>
                                                        <span>
                                                            {formatCurrency(
                                                                investmentReturns
                                                                    .fund2
                                                                    .investmentAmount ||
                                                                    0,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="return-row">
                                                        <span>
                                                            Purchase NAV
                                                        </span>
                                                        <span>
                                                            {formatCurrency(
                                                                investmentReturns
                                                                    .fund2
                                                                    .purchaseNav ||
                                                                    0,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="return-row">
                                                        <span>Units</span>
                                                        <span>
                                                            {(
                                                                investmentReturns
                                                                    .fund2
                                                                    .unitsPurchased ||
                                                                0
                                                            ).toFixed(4)}
                                                        </span>
                                                    </div>
                                                </>
                                            ) : (
                                                <>
                                                    <div className="return-row">
                                                        <span>Monthly SIP</span>
                                                        <span>
                                                            {formatCurrency(
                                                                investmentReturns
                                                                    .fund2
                                                                    .monthlyAmount ||
                                                                    0,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="return-row">
                                                        <span>
                                                            Installments
                                                        </span>
                                                        <span>
                                                            {investmentReturns
                                                                .fund2
                                                                .numberOfInstallments ||
                                                                0}{" "}
                                                            months
                                                        </span>
                                                    </div>
                                                    <div className="return-row">
                                                        <span>
                                                            Total Invested
                                                        </span>
                                                        <span>
                                                            {formatCurrency(
                                                                investmentReturns
                                                                    .fund2
                                                                    .totalInvested ||
                                                                    0,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="return-row">
                                                        <span>Units</span>
                                                        <span>
                                                            {(
                                                                investmentReturns
                                                                    .fund2
                                                                    .totalUnits ||
                                                                0
                                                            ).toFixed(4)}
                                                        </span>
                                                    </div>
                                                </>
                                            )}
                                            <div className="return-row">
                                                <span>Current Value</span>
                                                <span className="highlight">
                                                    {formatCurrency(
                                                        investmentReturns.fund2
                                                            .currentValue || 0,
                                                    )}
                                                </span>
                                            </div>
                                            <div className="return-row total">
                                                <span>Returns</span>
                                                <span
                                                    className={
                                                        (investmentReturns.fund2
                                                            .returns || 0) >= 0
                                                            ? "text-success"
                                                            : "text-danger"
                                                    }
                                                >
                                                    {formatCurrency(
                                                        investmentReturns.fund2
                                                            .returns || 0,
                                                    )}{" "}
                                                    (
                                                    {(investmentReturns.fund2
                                                        .returnsPercent || 0) >=
                                                    0
                                                        ? "+"
                                                        : ""}
                                                    {(
                                                        investmentReturns.fund2
                                                            .returnsPercent || 0
                                                    ).toFixed(2)}
                                                    %)
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Winner Banner */}
                                {investmentReturns.fund1.returnsPercent !==
                                    investmentReturns.fund2.returnsPercent && (
                                    <div className="winner-mini">
                                        🏆{" "}
                                        {investmentMode === "lumpsum"
                                            ? "Lumpsum"
                                            : "SIP"}{" "}
                                        Winner:{" "}
                                        <strong>
                                            {investmentReturns.fund1
                                                .returnsPercent >
                                            investmentReturns.fund2
                                                .returnsPercent
                                                ? comparisonData.fund1.fund
                                                      ?.name
                                                : comparisonData.fund2.fund
                                                      ?.name}
                                        </strong>{" "}
                                        with{" "}
                                        {Math.abs(
                                            investmentReturns.fund1
                                                .returnsPercent -
                                                investmentReturns.fund2
                                                    .returnsPercent,
                                        ).toFixed(2)}
                                        % higher returns (Extra profit:{" "}
                                        {formatCurrency(
                                            Math.abs(
                                                (investmentReturns.fund1
                                                    .currentValue || 0) -
                                                    (investmentReturns.fund2
                                                        .currentValue || 0),
                                            ),
                                        )}
                                        )
                                    </div>
                                )}
                            </div>
                        )}

                    {/* Warning when SIP data is insufficient */}
                    {comparisonData &&
                        investmentMode === "sip" &&
                        investmentReturns &&
                        (!investmentReturns.fund1 ||
                            !investmentReturns.fund2) && (
                            <div
                                className="alert alert-warning"
                                style={{
                                    marginTop: "1rem",
                                    marginBottom: "1rem",
                                }}
                            >
                                ⚠️ Not enough data for SIP comparison with the
                                selected time period. Please select a longer
                                duration (at least 2 months) for accurate SIP
                                calculations.
                            </div>
                        )}

                    {/* Chart */}
                    {chartData && (
                        <div className="comparison-chart-container">
                            <h3>📈 Performance Comparison (% Change)</h3>
                            <div className="comparison-chart">
                                <Line data={chartData} options={chartOptions} />
                            </div>
                            <p className="chart-note">
                                * Chart shows percentage change from the first
                                available NAV in the selected period
                            </p>
                        </div>
                    )}

                    {/* Download PDF Button */}
                    {investmentReturns && (
                        <div className="download-report-section">
                            <button
                                onClick={downloadPDF}
                                className="btn btn-primary download-report-btn"
                            >
                                📄 Download Comparison Report (PDF)
                            </button>
                            <p className="download-hint">
                                Download a detailed PDF report with all
                                comparison data
                            </p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default CompareFunds;
