import api from "./api";

// Categories
export const getCategories = (includeInactive = false) =>
  api.get("/categories", { params: { includeInactive } });

// Shared cache for the active categories used by the storefront
// (header, home, shop). Callers get the same in-flight promise, so
// navigating between pages only triggers one request.
let publicCategoriesPromise = null;

export const getPublicCategories = () => {
  if (!publicCategoriesPromise) {
    publicCategoriesPromise = getCategories().catch((error) => {
      publicCategoriesPromise = null;
      throw error;
    });
  }

  return publicCategoriesPromise;
};

export const invalidateCategories = () => {
  publicCategoriesPromise = null;
};

export const getCategory = (id) => api.get(`/categories/${id}`);
export const createCategory = (payload) => api.post("/categories", payload);
export const updateCategory = (id, payload) =>
  api.patch(`/categories/${id}`, payload);
export const deleteCategory = (id) => api.delete(`/categories/${id}`);

// Products
export const getProducts = (params = {}) => api.get("/products", { params });
export const getProduct = (id) => api.get(`/products/${id}`);
export const getProductBySlug = (slug) => api.get(`/products/slug/${slug}`);
export const createProduct = (payload) => api.post("/products", payload);
export const updateProduct = (id, payload) =>
  api.patch(`/products/${id}`, payload);
export const deleteProduct = (id) => api.delete(`/products/${id}`);

// Variants
export const getVariants = (params = {}) =>
  api.get("/product-variants", { params });
export const getVariant = (id) => api.get(`/product-variants/${id}`);
export const createVariant = (payload) =>
  api.post("/product-variants", payload);
export const updateVariant = (id, payload) =>
  api.patch(`/product-variants/${id}`, payload);
export const deleteVariant = (id) => api.delete(`/product-variants/${id}`);

// Images (multipart/form-data)
export const getImages = (params = {}) => api.get("/product-images", { params });
export const createImage = (formData) =>
  api.post("/product-images", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
export const updateImage = (id, formData) =>
  api.patch(`/product-images/${id}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
export const deleteImage = (id) => api.delete(`/product-images/${id}`);
