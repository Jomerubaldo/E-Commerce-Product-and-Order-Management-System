import api from "./api";

// Sales reports (admin)
export const getSalesReport = (params = {}) =>
  api.get("/reports/sales", { params });

// Download sales report as a CSV file (admin)
export const exportSalesReport = (params = {}) =>
  api.get("/reports/sales/export", { params, responseType: "blob" });

// Lightweight live sales trend used by the real-time chart (admin)
export const getSalesTrend = (params = {}) =>
  api.get("/reports/sales-trend", { params });

// Dashboard summary (admin)
export const getDashboardSummary = () => api.get("/reports/dashboard");
