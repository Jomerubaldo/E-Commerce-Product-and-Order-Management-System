import api from "./api";

export const getReviews = (params = {}) => api.get("/reviews", { params });
export const getReview = (id) => api.get(`/reviews/${id}`);
export const createReview = (payload) => api.post("/reviews", payload);
export const updateReview = (id, payload) =>
  api.patch(`/reviews/${id}`, payload);
export const deleteReview = (id) => api.delete(`/reviews/${id}`);
