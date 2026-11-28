import { useEffect, useState } from "react";
import {
  createImage,
  createProduct,
  createVariant,
  deleteImage,
  deleteProduct,
  deleteVariant,
  getCategories,
  getImages,
  getProducts,
  getVariants,
  updateImage,
  updateProduct,
  updateVariant,
} from "../../services/catalogService";
import { formatCurrency, getErrorMessage } from "../../utils/format";

const emptyProduct = {
  categoryId: "",
  name: "",
  slug: "",
  description: "",
  price: "",
  status: "ACTIVE",
};

const emptyVariant = {
  sku: "",
  size: "",
  color: "",
  stock: "0",
  priceOverride: "",
};

function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyProduct);
  const [formBusy, setFormBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const [selectedProductId, setSelectedProductId] = useState(null);
  const [variants, setVariants] = useState([]);
  const [images, setImages] = useState([]);
  const [variantForm, setVariantForm] = useState(emptyVariant);
  const [editingVariantId, setEditingVariantId] = useState(null);
  const [variantBusy, setVariantBusy] = useState(false);
  const [variantMessage, setVariantMessage] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imageAlt, setImageAlt] = useState("");
  const [imageBusy, setImageBusy] = useState(false);
  const [imageMessage, setImageMessage] = useState("");

  const isEditing = editingId !== null;
  const selectedProduct = products.find((item) => item.id === selectedProductId);
  const inputClass =
    "w-full rounded-md border border-stone-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/30";

  const loadProducts = async () => {
    const response = await getProducts({ includeInactive: true });
    setProducts(response.data.data);
    setError("");
  };

  useEffect(() => {
    let cancelled = false;

    Promise.all([getProducts({ includeInactive: true }), getCategories(true)])
      .then(([productResponse, categoryResponse]) => {
        if (!cancelled) {
          setProducts(productResponse.data.data);
          setCategories(categoryResponse.data.data);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load products."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedProductId) return;

    let cancelled = false;

    Promise.all([
      getVariants({ productId: selectedProductId }),
      getImages({ productId: selectedProductId }),
    ])
      .then(([variantResponse, imageResponse]) => {
        if (!cancelled) {
          setVariants(variantResponse.data.data);
          setImages(imageResponse.data.data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setVariantMessage(getErrorMessage(err, "Failed to load product details."));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedProductId]);

  const resetProductForm = () => {
    setEditingId(null);
    setForm(emptyProduct);
    setFormError("");
  };

  const handleProductSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    setFormSuccess("");

    if (!form.name.trim() || !form.categoryId || form.price === "") {
      setFormError("Category, name, and price are required.");
      return;
    }

    setFormBusy(true);

    try {
      const payload = {
        name: form.name.trim(),
        categoryId: Number(form.categoryId),
        price: Number(form.price),
        status: form.status,
        description: form.description.trim() ? form.description.trim() : null,
        ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
      };

      if (isEditing) {
        await updateProduct(editingId, payload);
        setFormSuccess("Product updated successfully.");
      } else {
        await createProduct(payload);
        setFormSuccess("Product created successfully.");
      }

      resetProductForm();
      await loadProducts();
    } catch (err) {
      setFormError(getErrorMessage(err, "Failed to save product."));
    } finally {
      setFormBusy(false);
    }
  };

  const handleEditProduct = (product) => {
    setEditingId(product.id);
    setForm({
      categoryId: String(product.categoryId),
      name: product.name,
      slug: product.slug,
      description: product.description ?? "",
      price: String(product.price),
      status: product.status,
    });
    setFormError("");
    setFormSuccess("");
  };

  const handleToggleStatus = async (product) => {
    setFormBusy(true);
    setFormError("");

    try {
      await updateProduct(product.id, {
        status: product.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
      });
      await loadProducts();
    } catch (err) {
      setFormError(getErrorMessage(err, "Failed to update product status."));
    } finally {
      setFormBusy(false);
    }
  };

  const handleDeleteProduct = async (product) => {
    if (
      !window.confirm(
        `Delete "${product.name}"? Its variants and images will also be removed.`,
      )
    ) {
      return;
    }

    setFormBusy(true);
    setFormError("");

    try {
      await deleteProduct(product.id);
      if (editingId === product.id) resetProductForm();
      if (selectedProductId === product.id) {
        setSelectedProductId(null);
        setVariants([]);
        setImages([]);
      }
      await loadProducts();
    } catch (err) {
      setFormError(getErrorMessage(err, "Failed to delete product."));
    } finally {
      setFormBusy(false);
    }
  };

  const resetVariantForm = () => {
    setEditingVariantId(null);
    setVariantForm(emptyVariant);
  };

  const handleVariantSubmit = async (event) => {
    event.preventDefault();
    setVariantMessage("");

    if (!variantForm.sku.trim() || !variantForm.size.trim() || !variantForm.color.trim()) {
      setVariantMessage("SKU, size, and color are required.");
      return;
    }

    setVariantBusy(true);

    try {
      const payload = {
        productId: selectedProductId,
        sku: variantForm.sku.trim(),
        size: variantForm.size.trim(),
        color: variantForm.color.trim(),
        stock: Number(variantForm.stock) || 0,
        priceOverride: variantForm.priceOverride
          ? Number(variantForm.priceOverride)
          : null,
      };

      if (editingVariantId) {
        await updateVariant(editingVariantId, payload);
        setVariantMessage("Variant updated.");
      } else {
        await createVariant(payload);
        setVariantMessage("Variant added.");
      }

      resetVariantForm();
      const response = await getVariants({ productId: selectedProductId });
      setVariants(response.data.data);
    } catch (err) {
      setVariantMessage(getErrorMessage(err, "Failed to save variant."));
    } finally {
      setVariantBusy(false);
    }
  };

  const handleEditVariant = (variant) => {
    setEditingVariantId(variant.id);
    setVariantForm({
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      stock: String(variant.stock),
      priceOverride:
        variant.priceOverride === null ? "" : String(variant.priceOverride),
    });
    setVariantMessage("");
  };

  const handleDeleteVariant = async (variant) => {
    setVariantBusy(true);
    setVariantMessage("");

    try {
      await deleteVariant(variant.id);
      setVariants((current) => current.filter((item) => item.id !== variant.id));
      setVariantMessage("Variant deleted.");
    } catch (err) {
      setVariantMessage(getErrorMessage(err, "Failed to delete variant."));
    } finally {
      setVariantBusy(false);
    }
  };

  const refreshImages = async () => {
    const response = await getImages({ productId: selectedProductId });
    setImages(response.data.data);
  };

  const handleImageUpload = async (event) => {
    event.preventDefault();
    setImageMessage("");

    if (!imageFile) {
      setImageMessage("Please choose an image.");
      return;
    }

    setImageBusy(true);
    const formData = new FormData();
    formData.append("productId", String(selectedProductId));
    formData.append("image", imageFile);
    if (imageAlt.trim()) formData.append("altText", imageAlt.trim());

    try {
      await createImage(formData);
      setImageFile(null);
      setImageAlt("");
      event.target.reset();
      await refreshImages();
      setImageMessage("Image uploaded.");
    } catch (err) {
      setImageMessage(getErrorMessage(err, "Failed to upload image."));
    } finally {
      setImageBusy(false);
    }
  };

  const handlePrimaryImage = async (image) => {
    setImageBusy(true);
    setImageMessage("");

    try {
      const formData = new FormData();
      formData.append("isPrimary", "true");
      await updateImage(image.id, formData);
      await refreshImages();
      setImageMessage("Primary image updated.");
    } catch (err) {
      setImageMessage(getErrorMessage(err, "Failed to set primary image."));
    } finally {
      setImageBusy(false);
    }
  };

  const handleDeleteImage = async (image) => {
    setImageBusy(true);
    setImageMessage("");

    try {
      await deleteImage(image.id);
      await refreshImages();
      setImageMessage("Image deleted.");
      await loadProducts();
    } catch (err) {
      setImageMessage(getErrorMessage(err, "Failed to delete image."));
    } finally {
      setImageBusy(false);
    }
  };

  return (
    <div>
      <h2 className="mb-6 text-xl font-semibold">Products</h2>

      <form
        onSubmit={handleProductSubmit}
        className="max-w-xl space-y-4 rounded-lg border border-stone-200 bg-white p-6 shadow-sm"
      >
        <h3 className="text-lg font-semibold">
          {isEditing ? "Edit product" : "Add product"}
        </h3>

        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="product-category">
            Category
          </label>
          <select
            id="product-category"
            value={form.categoryId}
            onChange={(event) =>
              setForm({ ...form, categoryId: event.target.value })
            }
            className={inputClass}
          >
            <option value="">Select category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
                {!category.isActive ? " (inactive)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="product-name">
            Name
          </label>
          <input
            id="product-name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            placeholder="Oversized Black Shirt"
            className={inputClass}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="product-price">
              Price
            </label>
            <input
              id="product-price"
              type="number"
              min={0}
              step="0.01"
              value={form.price}
              onChange={(event) =>
                setForm({ ...form, price: event.target.value })
              }
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="product-status">
              Status
            </label>
            <select
              id="product-status"
              value={form.status}
              onChange={(event) =>
                setForm({ ...form, status: event.target.value })
              }
              className={inputClass}
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="product-slug">
            Slug <span className="text-stone-400">(optional)</span>
          </label>
          <input
            id="product-slug"
            value={form.slug}
            onChange={(event) => setForm({ ...form, slug: event.target.value })}
            className={inputClass}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="product-description">
            Description
          </label>
          <textarea
            id="product-description"
            rows={3}
            value={form.description}
            onChange={(event) =>
              setForm({ ...form, description: event.target.value })
            }
            className={inputClass}
          />
        </div>

        {formError && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
            {formError}
          </p>
        )}
        {formSuccess && (
          <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-600">
            {formSuccess}
          </p>
        )}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={formBusy}
            className="flex-1 rounded-md bg-green-500 px-4 py-2 text-sm font-semibold text-white hover:bg-green-600 disabled:opacity-60"
          >
            {formBusy
              ? "Saving..."
              : isEditing
                ? "Save changes"
                : "Add product"}
          </button>
          {isEditing && (
            <button
              type="button"
              onClick={resetProductForm}
              className="rounded-md border border-stone-300 px-4 py-2 text-sm"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="mt-8 overflow-x-auto rounded-lg border border-stone-200 shadow-sm">
        <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
          <thead className="bg-stone-50">
            <tr>
              {["Name", "Category", "Price", "Status", "Actions"].map((label) => (
                <th
                  key={label}
                  className="px-4 py-3 font-semibold uppercase tracking-wider text-stone-600"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 bg-white">
            {loading && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-stone-500">
                  Loading products...
                </td>
              </tr>
            )}
            {!loading && error && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-red-600">
                  {error}
                </td>
              </tr>
            )}
            {!loading && !error && products.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-stone-500">
                  No products yet. Add one using the form above.
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              products.map((product) => (
                <tr key={product.id} className="hover:bg-stone-50">
                  <td className="px-4 py-3 font-medium">
                    {product.name}
                    <p className="text-xs font-normal text-stone-400">
                      {product.slug}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-stone-600">
                    {product.category?.name}
                  </td>
                  <td className="px-4 py-3">{formatCurrency(product.price)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${
                        product.status === "ACTIVE"
                          ? "bg-green-100 text-green-700"
                          : "bg-stone-200 text-stone-600"
                      }`}
                    >
                      {product.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedProductId === product.id) {
                            setSelectedProductId(null);
                            setVariants([]);
                            setImages([]);
                          } else {
                            setSelectedProductId(product.id);
                          }
                          setVariantMessage("");
                          setImageMessage("");
                        }}
                        className="rounded border border-stone-300 px-2 py-1 hover:bg-stone-100"
                      >
                        {selectedProductId === product.id ? "Close" : "Manage"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditProduct(product)}
                        className="rounded border border-stone-300 px-2 py-1 hover:bg-stone-100"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(product)}
                        className="rounded border border-amber-300 px-2 py-1 text-amber-700 hover:bg-amber-50"
                      >
                        {product.status === "ACTIVE"
                          ? "Deactivate"
                          : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(product)}
                        className="rounded border border-red-300 px-2 py-1 text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {selectedProduct && (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-lg border border-stone-200 bg-white p-6">
            <h3 className="text-lg font-semibold">
              Variants — {selectedProduct.name}
            </h3>

            <form onSubmit={handleVariantSubmit} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  className={inputClass}
                  placeholder="SKU"
                  value={variantForm.sku}
                  onChange={(event) =>
                    setVariantForm({ ...variantForm, sku: event.target.value })
                  }
                />
                <input
                  className={inputClass}
                  placeholder="Size"
                  value={variantForm.size}
                  onChange={(event) =>
                    setVariantForm({ ...variantForm, size: event.target.value })
                  }
                />
                <input
                  className={inputClass}
                  placeholder="Color"
                  value={variantForm.color}
                  onChange={(event) =>
                    setVariantForm({ ...variantForm, color: event.target.value })
                  }
                />
                <input
                  className={inputClass}
                  type="number"
                  min={0}
                  placeholder="Stock"
                  value={variantForm.stock}
                  onChange={(event) =>
                    setVariantForm({ ...variantForm, stock: event.target.value })
                  }
                />
                <input
                  className={inputClass}
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Price override (optional)"
                  value={variantForm.priceOverride}
                  onChange={(event) =>
                    setVariantForm({
                      ...variantForm,
                      priceOverride: event.target.value,
                    })
                  }
                />
              </div>

              {variantMessage && (
                <p className="text-sm text-stone-600">{variantMessage}</p>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={variantBusy}
                  className="rounded-md bg-neutral-950 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  {editingVariantId ? "Update variant" : "Add variant"}
                </button>
                {editingVariantId && (
                  <button
                    type="button"
                    onClick={resetVariantForm}
                    className="rounded-md border border-stone-300 px-4 py-2 text-sm"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="mt-5 space-y-2">
              {variants.length === 0 && (
                <p className="text-sm text-stone-500">No variants yet.</p>
              )}
              {variants.map((variant) => (
                <div
                  key={variant.id}
                  className="flex items-center justify-between rounded border border-stone-200 px-3 py-2 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {variant.size} / {variant.color}
                    </p>
                    <p className="text-xs text-stone-500">
                      {variant.sku} — {variant.stock} in stock
                      {variant.priceOverride
                        ? ` — ${formatCurrency(variant.priceOverride)}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => handleEditVariant(variant)}
                      className="text-stone-600 underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVariant(variant)}
                      className="text-red-600 underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-stone-200 bg-white p-6">
            <h3 className="text-lg font-semibold">
              Images — {selectedProduct.name}
            </h3>

            <form onSubmit={handleImageUpload} className="mt-4 space-y-3">
              <input
                type="file"
                accept="image/*"
                onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
                className="block w-full text-sm"
              />
              <input
                className={inputClass}
                placeholder="Alt text (optional)"
                value={imageAlt}
                onChange={(event) => setImageAlt(event.target.value)}
              />
              {imageMessage && (
                <p className="text-sm text-stone-600">{imageMessage}</p>
              )}
              <button
                type="submit"
                disabled={imageBusy}
                className="rounded-md bg-neutral-950 px-4 py-2 text-sm text-white disabled:opacity-50"
              >
                {imageBusy ? "Uploading..." : "Upload image"}
              </button>
            </form>

            <div className="mt-5 grid grid-cols-3 gap-3">
              {images.map((image) => (
                <div
                  key={image.id}
                  className="overflow-hidden rounded border border-stone-200"
                >
                  <img
                    src={image.imageUrl}
                    alt={image.altText || ""}
                    className="h-20 w-full object-cover"
                  />
                  <div className="space-y-1 p-2 text-xs">
                    {image.isPrimary && (
                      <p className="font-semibold text-green-600">Primary</p>
                    )}
                    <button
                      type="button"
                      onClick={() => handlePrimaryImage(image)}
                      disabled={imageBusy}
                      className="block text-stone-600 underline"
                    >
                      Set primary
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteImage(image)}
                      disabled={imageBusy}
                      className="block text-red-600 underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              {images.length === 0 && (
                <p className="col-span-3 text-sm text-stone-500">
                  No images yet.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Products;
