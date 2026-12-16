import api from "./api";

// Sales reports (admin)
export const getSalesReport = (params = {}) =>
  api.get("/reports/sales", { params });

// Lightweight live sales trend used by the real-time chart (admin)
export const getSalesTrend = (params = {}) =>
  api.get("/reports/sales-trend", { params });

// Dashboard summary (admin)
export const getDashboardSummary = () => api.get("/reports/dashboard");

// Advanced SQL insights: views, stored procedure, function, triggers (admin)
export const getDatabaseInsights = (params = {}) =>
  api.get("/reports/database-insights", { params });
