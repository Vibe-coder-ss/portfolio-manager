import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { subscriptionAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";

const Subscription = () => {
    const { user, refreshUser } = useAuth();
    const navigate = useNavigate();
    const [plans, setPlans] = useState([]);
    const [currentSubscription, setCurrentSubscription] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // Payment form state
    const [showPaymentForm, setShowPaymentForm] = useState(false);
    const [selectedPlan, setSelectedPlan] = useState(null);
    const [paymentLoading, setPaymentLoading] = useState(false);
    const [cardDetails, setCardDetails] = useState({
        card_name: "",
        card_number: "",
        card_expiry: "",
        card_cvv: "",
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [plansRes, subRes] = await Promise.all([
                subscriptionAPI.getPlans(),
                subscriptionAPI.getCurrentSubscription(),
            ]);
            setPlans(plansRes.data.plans);
            setCurrentSubscription(subRes.data);
        } catch (err) {
            setError("Failed to load subscription data");
        } finally {
            setLoading(false);
        }
    };

    const handleSelectPlan = (plan) => {
        setSelectedPlan(plan);
        setShowPaymentForm(true);
        setError("");
        setSuccess("");
    };

    const handleCardChange = (e) => {
        const { name, value } = e.target;
        let formattedValue = value;

        // Format card number with spaces
        if (name === "card_number") {
            formattedValue = value
                .replace(/\s/g, "")
                .replace(/(\d{4})/g, "$1 ")
                .trim()
                .slice(0, 19);
        }

        // Format expiry date
        if (name === "card_expiry") {
            formattedValue = value
                .replace(/\D/g, "")
                .replace(/(\d{2})(\d)/, "$1/$2")
                .slice(0, 5);
        }

        // Limit CVV
        if (name === "card_cvv") {
            formattedValue = value.replace(/\D/g, "").slice(0, 4);
        }

        setCardDetails((prev) => ({
            ...prev,
            [name]: formattedValue,
        }));
    };

    const handlePayment = async (e) => {
        e.preventDefault();
        setError("");
        setSuccess("");
        setPaymentLoading(true);

        // Basic validation
        if (!cardDetails.card_name || !cardDetails.card_number ||
            !cardDetails.card_expiry || !cardDetails.card_cvv) {
            setError("Please fill in all card details");
            setPaymentLoading(false);
            return;
        }

        try {
            const response = await subscriptionAPI.subscribe({
                plan_id: selectedPlan.id,
                card_name: cardDetails.card_name,
                card_number: cardDetails.card_number.replace(/\s/g, ""),
                card_expiry: cardDetails.card_expiry,
                card_cvv: cardDetails.card_cvv,
            });

            setSuccess(`🎉 ${response.data.message} Transaction ID: ${response.data.transaction_id}`);
            setShowPaymentForm(false);
            setCardDetails({
                card_name: "",
                card_number: "",
                card_expiry: "",
                card_cvv: "",
            });

            // Refresh subscription data
            fetchData();

            // Refresh user context
            if (refreshUser) {
                refreshUser();
            }

            // Redirect to dashboard after 3 seconds
            setTimeout(() => {
                navigate("/dashboard");
            }, 3000);
        } catch (err) {
            setError(err.response?.data?.error || "Payment failed. Please try again.");
        } finally {
            setPaymentLoading(false);
        }
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0,
        }).format(amount);
    };

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };

    if (loading) {
        return (
            <div className="loading-container">
                <div className="loading-spinner"></div>
                <p>Loading subscription details...</p>
            </div>
        );
    }

    const isPremium = currentSubscription?.is_premium;
    const activeSub = currentSubscription?.subscription;

    return (
        <div className="subscription-container">
            <div className="page-header">
                <h1>💎 Premium Subscription</h1>
                <p>Unlock advanced features with our premium plan</p>
            </div>

            {error && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            {/* Current Subscription Status */}
            {isPremium && activeSub && (
                <div className="current-subscription-card">
                    <div className="subscription-status premium">
                        <span className="status-badge">✨ Premium Active</span>
                    </div>
                    <div className="subscription-details">
                        <h3>Your Subscription</h3>
                        <div className="detail-grid">
                            <div className="detail-item">
                                <span className="label">Plan</span>
                                <span className="value">{activeSub.plan_name}</span>
                            </div>
                            <div className="detail-item">
                                <span className="label">Start Date</span>
                                <span className="value">{formatDate(activeSub.start_date)}</span>
                            </div>
                            <div className="detail-item">
                                <span className="label">End Date</span>
                                <span className="value">{formatDate(activeSub.end_date)}</span>
                            </div>
                            <div className="detail-item">
                                <span className="label">Days Remaining</span>
                                <span className="value highlight">{activeSub.days_remaining} days</span>
                            </div>
                            <div className="detail-item">
                                <span className="label">Amount Paid</span>
                                <span className="value">{formatCurrency(activeSub.amount_paid)}</span>
                            </div>
                            <div className="detail-item">
                                <span className="label">Transaction ID</span>
                                <span className="value">{activeSub.transaction_id}</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Free Tier Message */}
            {!isPremium && (
                <div className="free-tier-message">
                    <div className="free-icon">🆓</div>
                    <h3>You're on the Free Plan</h3>
                    <p>Upgrade to Premium to unlock all features!</p>
                </div>
            )}

            {/* Subscription Plans */}
            <div className="plans-section">
                <h2>Available Plans</h2>
                <div className="plans-grid">
                    {plans.map((plan) => (
                        <div key={plan.id} className={`plan-card ${isPremium ? 'current' : ''}`}>
                            <div className="plan-header">
                                <h3>{plan.name}</h3>
                                <div className="plan-price">
                                    <span className="price">{formatCurrency(plan.price)}</span>
                                    <span className="period">/ year</span>
                                </div>
                            </div>
                            <div className="plan-description">
                                <p>{plan.description}</p>
                            </div>
                            <div className="plan-features">
                                <h4>Features:</h4>
                                <ul>
                                    {plan.features?.split(",").map((feature, idx) => (
                                        <li key={idx}>✓ {feature.trim()}</li>
                                    ))}
                                </ul>
                            </div>
                            <div className="plan-action">
                                {isPremium ? (
                                    <button className="btn btn-secondary" disabled>
                                        Current Plan
                                    </button>
                                ) : (
                                    <button
                                        className="btn btn-primary"
                                        onClick={() => handleSelectPlan(plan)}
                                    >
                                        Subscribe Now
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Payment Form Modal */}
            {showPaymentForm && selectedPlan && (
                <div className="modal-overlay" onClick={() => setShowPaymentForm(false)}>
                    <div className="modal payment-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>💳 Complete Payment</h2>
                            <button
                                onClick={() => setShowPaymentForm(false)}
                                className="modal-close"
                            >
                                &times;
                            </button>
                        </div>
                        <div className="modal-body">
                            <div className="payment-summary">
                                <h3>{selectedPlan.name}</h3>
                                <p className="payment-amount">
                                    Amount: <strong>{formatCurrency(selectedPlan.price)}</strong>
                                </p>
                            </div>

                            <form onSubmit={handlePayment} className="payment-form">
                                <div className="form-group">
                                    <label htmlFor="card_name">Cardholder Name</label>
                                    <input
                                        type="text"
                                        id="card_name"
                                        name="card_name"
                                        value={cardDetails.card_name}
                                        onChange={handleCardChange}
                                        placeholder="John Doe"
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="card_number">Card Number</label>
                                    <input
                                        type="text"
                                        id="card_number"
                                        name="card_number"
                                        value={cardDetails.card_number}
                                        onChange={handleCardChange}
                                        placeholder="4111 1111 1111 1111"
                                        required
                                    />
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="card_expiry">Expiry Date</label>
                                        <input
                                            type="text"
                                            id="card_expiry"
                                            name="card_expiry"
                                            value={cardDetails.card_expiry}
                                            onChange={handleCardChange}
                                            placeholder="MM/YY"
                                            required
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="card_cvv">CVV</label>
                                        <input
                                            type="text"
                                            id="card_cvv"
                                            name="card_cvv"
                                            value={cardDetails.card_cvv}
                                            onChange={handleCardChange}
                                            placeholder="123"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="payment-notice">
                                    <p>🔒 This is a demo payment. No real charges will be made.</p>
                                </div>

                                <div className="form-actions">
                                    <button
                                        type="button"
                                        onClick={() => setShowPaymentForm(false)}
                                        className="btn btn-secondary"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn btn-primary"
                                        disabled={paymentLoading}
                                    >
                                        {paymentLoading ? "Processing..." : `Pay ${formatCurrency(selectedPlan.price)}`}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Subscription History */}
            {currentSubscription?.history?.length > 0 && (
                <div className="subscription-history">
                    <h2>Subscription History</h2>
                    <div className="table-container">
                        <table className="history-table">
                            <thead>
                                <tr>
                                    <th>Plan</th>
                                    <th>Start Date</th>
                                    <th>End Date</th>
                                    <th>Amount</th>
                                    <th>Status</th>
                                    <th>Transaction ID</th>
                                </tr>
                            </thead>
                            <tbody>
                                {currentSubscription.history.map((sub) => (
                                    <tr key={sub.id}>
                                        <td>{sub.plan_name}</td>
                                        <td>{formatDate(sub.start_date)}</td>
                                        <td>{formatDate(sub.end_date)}</td>
                                        <td>{formatCurrency(sub.amount_paid)}</td>
                                        <td>
                                            <span className={`status-badge ${sub.is_expired ? 'expired' : 'active'}`}>
                                                {sub.is_expired ? 'Expired' : 'Active'}
                                            </span>
                                        </td>
                                        <td>{sub.transaction_id}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Subscription;
