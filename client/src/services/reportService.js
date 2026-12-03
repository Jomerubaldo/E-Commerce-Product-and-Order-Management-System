import api from "./api";

// Sales reports (admin)
export const getSalesReport = (params = {}) =>
  api.get("/reports/sales", { params });

// Dashboard summary (admin)
export const getDashboardSummary = () => api.get("/reports/dashboard");
