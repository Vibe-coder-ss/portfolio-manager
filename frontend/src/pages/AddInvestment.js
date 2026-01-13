import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { mutualFundsAPI, investmentsAPI } from '../services/api';

const AddInvestment = () => {
  const [mutualFunds, setMutualFunds] = useState([]);
  const [formData, setFormData] = useState({
    mutual_fund_id: '',
    purchase_date: '',
    nav: '',
    units: ''
  });
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchMutualFunds();
  }, []);

  const fetchMutualFunds = async () => {
    try {
      const response = await mutualFundsAPI.getAll();
      setMutualFunds(response.data.mutual_funds);
    } catch (err) {
      setError('Failed to load mutual funds');
    } finally {
      setFetchLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      await investmentsAPI.create(formData);
      setSuccess('Investment added successfully!');
      setFormData({
        mutual_fund_id: '',
        purchase_date: '',
        nav: '',
        units: ''
      });
      setTimeout(() => navigate('/dashboard'), 1500);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add investment');
    } finally {
      setLoading(false);
    }
  };

  const calculateTotalAmount = () => {
    const nav = parseFloat(formData.nav) || 0;
    const units = parseFloat(formData.units) || 0;
    return (nav * units).toFixed(2);
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(amount);
  };

  if (fetchLoading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading mutual funds...</p>
      </div>
    );
  }

  const selectedFund = mutualFunds.find(f => f.id === parseInt(formData.mutual_fund_id));

  return (
    <div className="add-investment-container">
      <div className="page-header">
        <h1>Add New Investment</h1>
        <p>Track your mutual fund purchase</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="add-investment-content">
        <form onSubmit={handleSubmit} className="investment-form">
          <div className="form-group">
            <label htmlFor="mutual_fund_id">Select Mutual Fund</label>
            <select
              id="mutual_fund_id"
              name="mutual_fund_id"
              value={formData.mutual_fund_id}
              onChange={handleChange}
              required
            >
              <option value="">-- Select a Mutual Fund --</option>
              {mutualFunds.map(fund => (
                <option key={fund.id} value={fund.id}>
                  {fund.name} ({fund.category})
                </option>
              ))}
            </select>
          </div>

          {selectedFund && (
            <div className="fund-details-card">
              <h4>{selectedFund.name}</h4>
              <p className="fund-category">{selectedFund.category}</p>
              <p className="fund-description">{selectedFund.description}</p>
              <p className="fund-nav">Current NAV: {formatCurrency(selectedFund.current_nav)}</p>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="purchase_date">Purchase Date</label>
            <input
              type="date"
              id="purchase_date"
              name="purchase_date"
              value={formData.purchase_date}
              onChange={handleChange}
              max={new Date().toISOString().split('T')[0]}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="nav">Purchase NAV (₹)</label>
              <input
                type="number"
                id="nav"
                name="nav"
                value={formData.nav}
                onChange={handleChange}
                placeholder="e.g., 45.50"
                step="0.01"
                min="0.01"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="units">Units Allocated</label>
              <input
                type="number"
                id="units"
                name="units"
                value={formData.units}
                onChange={handleChange}
                placeholder="e.g., 100.000"
                step="0.001"
                min="0.001"
                required
              />
            </div>
          </div>

          {formData.nav && formData.units && (
            <div className="investment-summary">
              <h4>Investment Summary</h4>
              <div className="summary-row">
                <span>NAV at Purchase:</span>
                <span>{formatCurrency(parseFloat(formData.nav))}</span>
              </div>
              <div className="summary-row">
                <span>Units:</span>
                <span>{parseFloat(formData.units).toFixed(3)}</span>
              </div>
              <div className="summary-row total">
                <span>Total Investment:</span>
                <span>{formatCurrency(calculateTotalAmount())}</span>
              </div>
            </div>
          )}

          <div className="form-actions">
            <button 
              type="button" 
              onClick={() => navigate('/dashboard')}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? 'Adding...' : 'Add Investment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddInvestment;
