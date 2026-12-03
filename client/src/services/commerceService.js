import api from "./api";

// Cart
export const getMyCart = () => api.get("/carts/me");
export const addCartItem = (payload) => api.post("/cart-items", payload);
export const updateCartItem = (id, payload) =>
  api.patch(`/cart-items/${id}`, payload);
export const deleteCartItem = (id) => api.delete(`/cart-items/${id}`);

// Orders
export const createOrder = (payload) => api.post("/orders", payload);
export const getOrders = (params = {}) => api.get("/orders", { params });
export const getOrder = (id) => api.get(`/orders/${id}`);
export const cancelOrder = (id) => api.patch(`/orders/${id}/cancel`);
export const updateOrderStatus = (id, status) =>
  api.patch(`/orders/${id}/status`, { status });
export const deleteOrder = (id) => api.delete(`/orders/${id}`);

// Payments (demo gateway)
export const getPayments = () => api.get("/payments");
export const getPayment = (id) => api.get(`/payments/${id}`);
export const addPaymentProof = (id, formData) =>
  api.post(`/payments/${id}/proofs`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
export const verifyPayment = (id, status) =>
  api.patch(`/payments/${id}/verify`, { status });
export const updatePayment = (id, payload) =>
  api.patch(`/payments/${id}`, payload);

// Inventory
export const getInventoryMovements = (params = {}) =>
  api.get("/inventory-movements", { params });
export const createInventoryMovement = (payload) =>
  api.post("/inventory-movements", payload);
