import api from "./api";

export const getAuditTrail = (params = {}) =>
  api.get("/audit-trail", { params });
