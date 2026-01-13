import axios from "axios";

const API_BASE_URL =
    process.env.REACT_APP_API_URL || "http://localhost:8000/api";

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        "Content-Type": "application/json",
    },
});

// Add token to requests
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("token");
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    },
);

// Handle response errors
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            window.location.href = "/login";
        }
        return Promise.reject(error);
    },
);

// Auth APIs
export const authAPI = {
    signup: (data) => api.post("/auth/signup", data),
    login: (data) => api.post("/auth/login", data),
    getCurrentUser: () => api.get("/auth/me"),
};

// Mutual Funds APIs
export const mutualFundsAPI = {
    getAll: () => api.get("/mutual-funds/"),
    getById: (id) => api.get(`/mutual-funds/${id}`),
};

// Investments APIs
export const investmentsAPI = {
    getAll: () => api.get("/investments/"),
    create: (data) => api.post("/investments/", data),
    update: (id, data) => api.put(`/investments/${id}`, data),
    delete: (id) => api.delete(`/investments/${id}`),
    previewCSV: (file) => {
        const formData = new FormData();
        formData.append("file", file);
        return api.post("/investments/preview-csv", formData, {
            headers: {
                "Content-Type": "multipart/form-data",
            },
        });
    },
    uploadCSV: (file, mode = "add") => {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("mode", mode);
        return api.post("/investments/upload-csv", formData, {
            headers: {
                "Content-Type": "multipart/form-data",
            },
        });
    },
};

// Admin APIs
export const adminAPI = {
    getAllMutualFunds: () => api.get("/admin/mutual-funds"),
    createMutualFund: (data) => api.post("/admin/mutual-funds", data),
    updateMutualFund: (id, data) => api.put(`/admin/mutual-funds/${id}`, data),
    deleteMutualFund: (id) => api.delete(`/admin/mutual-funds/${id}`),
    permanentlyDeleteMutualFund: (id) =>
        api.delete(`/admin/mutual-funds/${id}/permanent`),
    getAllUsers: () => api.get("/admin/users"),
    updateFundRiskStatus: (id, data) =>
        api.put(`/admin/mutual-funds/${id}/risk`, data),
    exportFundsCSV: () =>
        api.get("/admin/mutual-funds/export-csv", { responseType: "blob" }),
    previewNavUpdate: (file, navDate) => {
        const formData = new FormData();
        formData.append("file", file);
        if (navDate) {
            formData.append("nav_date", navDate);
        }
        return api.post("/admin/mutual-funds/preview-nav", formData, {
            headers: {
                "Content-Type": "multipart/form-data",
            },
        });
    },
    applyNavUpdate: (file, navDate) => {
        const formData = new FormData();
        formData.append("file", file);
        if (navDate) {
            formData.append("nav_date", navDate);
        }
        return api.post("/admin/mutual-funds/update-nav", formData, {
            headers: {
                "Content-Type": "multipart/form-data",
            },
        });
    },
    getFundNavHistory: (fundId, limit = 30) =>
        api.get(`/admin/mutual-funds/${fundId}/nav-history?limit=${limit}`),
    getAllNavHistory: (limit = 50, date = null) => {
        let url = `/admin/nav-history/all?limit=${limit}`;
        if (date) url += `&date=${date}`;
        return api.get(url);
    },
    getNavUpdateDates: () => api.get("/admin/nav-history/dates"),
};

export default api;
