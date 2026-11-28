import api from "./api";

// Addresses (current user)
export const getAddresses = () => api.get("/addresses");
export const getAddress = (id) => api.get(`/addresses/${id}`);
export const createAddress = (payload) => api.post("/addresses", payload);
export const updateAddress = (id, payload) =>
  api.patch(`/addresses/${id}`, payload);
export const deleteAddress = (id) => api.delete(`/addresses/${id}`);

// Users (admin)
export const getUsers = (params = {}) => api.get("/users", { params });
export const getUser = (id) => api.get(`/users/${id}`);
export const createUser = (payload) => api.post("/users", payload);
export const updateUser = (id, payload) => api.patch(`/users/${id}`, payload);
export const deleteUser = (id) => api.delete(`/users/${id}`);
