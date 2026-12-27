import { useEffect, useRef, useState } from "react";
import { ImagePlus, Pencil, Plus, Settings2, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import PageHeader from "@/components/admin/PageHeader";
import PaginationBar from "@/components/PaginationBar";
import FeedbackAlertDialog from "@/components/FeedbackAlertDialog";
import { TableRowsSkeleton } from "@/components/skeletons/AdminSkeletons";
import { optimizeImage } from "@/utils/cloudinary";
import StatusBadge from "@/components/admin/StatusBadge";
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
import { formatCurrency } from "../../utils/format";
import { logActionError } from "../../utils/logger";
import { useAuthStore } from "@/store/authStore";

const PAGE_SIZE = 12;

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

export default function Products() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "ADMIN";

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [productBusy, setProductBusy] = useState(false);
  const [productError, setProductError] = useState("");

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
  const imageInputRef = useRef(null);

  const [productToDelete, setProductToDelete] = useState(null);
  const [variantToDelete, setVariantToDelete] = useState(null);
  const [imageToDelete, setImageToDelete] = useState(null);

  const selectedProduct = products.find((item) => item.id === selectedProductId);

  const requestKey = String(page);
  const loading = loadedKey !== requestKey;

  const loadProducts = async () => {
    const response = await getProducts({
      includeInactive: true,
      page,
      limit: PAGE_SIZE,
    });
    setProducts(response.data.data);
    setPagination(response.data.pagination ?? null);
    setError("");
  };

  const queueFeedback = (message) => {
    window.setTimeout(() => setFeedback(message), 220);
  };

  const reloadProducts = async () => {
    try {
      await loadProducts();
    } catch (err) {
      logActionError("Reload products failed", err);
      setError(
        "We couldn't refresh products right now. Please try again later.",
      );
    }
  };

  useEffect(() => {
    let cancelled = false;

    getCategories(true)
      .then((response) => {
        if (!cancelled) setCategories(response.data.data);
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load categories for product form failed", err);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    getProducts({ includeInactive: true, page, limit: PAGE_SIZE })
      .then((response) => {
        if (!cancelled) {
          setProducts(response.data.data);
          setPagination(response.data.pagination ?? null);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load products failed", err);
          setError(
            "We couldn't load products right now. Please try again later.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [page, requestKey]);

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
          logActionError("Load product details failed", err);
          setVariantMessage(
            "We couldn't load this product's details right now. Please try again.",
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedProductId]);

  const closeManage = () => {
    setSelectedProductId(null);
    setVariants([]);
    setImages([]);
    setVariantForm(emptyVariant);
    setEditingVariantId(null);
    setVariantMessage("");
    setImageMessage("");
    setVariantToDelete(null);
    setImageToDelete(null);
  };

  const openCreate = () => {
    setEditingProductId(null);
    setProductForm(emptyProduct);
    setProductError("");
    setDialogOpen(true);
  };

  const openEdit = (product) => {
    setEditingProductId(product.id);
    setProductForm({
      categoryId: String(product.categoryId),
      name: product.name,
      slug: product.slug,
      description: product.description ?? "",
      price: String(product.price),
      status: product.status,
    });
    setProductError("");
    setDialogOpen(true);
  };

  const handleProductSubmit = async (event) => {
    event.preventDefault();
    setProductError("");

    if (!productForm.name.trim() || !productForm.categoryId || productForm.price === "") {
      setProductError("Category, name, and price are required.");
      return;
    }

    setProductBusy(true);

    const wasEditing = Boolean(editingProductId);
    const productName = productForm.name.trim();

    try {
      const payload = {
        name: productName,
        categoryId: Number(productForm.categoryId),
        price: Number(productForm.price),
        status: productForm.status,
        description: productForm.description.trim()
          ? productForm.description.trim()
          : null,
        ...(productForm.slug.trim() ? { slug: productForm.slug.trim() } : {}),
      };

      if (editingProductId) {
        await updateProduct(editingProductId, payload);
      } else {
        await createProduct(payload);
      }

      setDialogOpen(false);
      setProductForm(emptyProduct);
      setEditingProductId(null);
      queueFeedback({
        title: wasEditing ? "Product updated" : "Product created",
        description: wasEditing
          ? `"${productName}" has been updated.`
          : `"${productName}" has been added to the catalog.`,
      });
      await reloadProducts();
    } catch (err) {
      logActionError("Save product failed", err);
      setProductError(
        "We couldn't save this product right now. Please try again.",
      );
    } finally {
      setProductBusy(false);
    }
  };

  const handleToggleStatus = async (product) => {
    const nextStatus = product.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    try {
      await updateProduct(product.id, { status: nextStatus });
      await reloadProducts();
      setFeedback({
        title:
          nextStatus === "ACTIVE" ? "Product activated" : "Product deactivated",
        description: `"${product.name}" is now ${
          nextStatus === "ACTIVE" ? "active" : "inactive"
        }.`,
      });
    } catch (err) {
      logActionError("Update product status failed", err);
      setFeedback({
        tone: "error",
        title: "Could not update product status",
        description:
          "We couldn't update this product's status right now. Please try again.",
      });
    }
  };

  const handleDeleteProduct = (product) => {
    setProductToDelete(product);
  };

  const handleConfirmDeleteProduct = async () => {
    const product = productToDelete;
    setProductToDelete(null);
    if (!product) return;

    try {
      await deleteProduct(product.id);
      if (selectedProductId === product.id) closeManage();
      await reloadProducts();
      queueFeedback({
        title: "Product deleted",
        description: `"${product.name}" and its variants and images were removed.`,
      });
    } catch (err) {
      logActionError("Delete product failed", err);
      queueFeedback({
        tone: "error",
        title: "Could not delete product",
        description:
          "We couldn't delete this product right now. Please try again.",
      });
    }
  };

  const resetVariantForm = () => {
    setEditingVariantId(null);
    setVariantForm(emptyVariant);
  };

  const handleVariantSubmit = async (event) => {
    event.preventDefault();
    setVariantMessage("");

    if (
      !variantForm.sku.trim() ||
      !variantForm.size.trim() ||
      !variantForm.color.trim()
    ) {
      setVariantMessage("SKU, size, and color are required.");
      return;
    }

    setVariantBusy(true);

    const wasEditing = Boolean(editingVariantId);
    const variantSku = variantForm.sku.trim();
    const variantLabel = `${variantForm.size.trim()}/${variantForm.color.trim()}`;

    try {
      const payload = {
        productId: selectedProductId,
        sku: variantSku,
        size: variantForm.size.trim(),
        color: variantForm.color.trim(),
        stock: Number(variantForm.stock) || 0,
        priceOverride: variantForm.priceOverride
          ? Number(variantForm.priceOverride)
          : null,
      };

      if (editingVariantId) {
        await updateVariant(editingVariantId, payload);
      } else {
        await createVariant(payload);
      }

      resetVariantForm();
      const response = await getVariants({ productId: selectedProductId });
      setVariants(response.data.data);
      await reloadProducts();
      setFeedback({
        title: wasEditing ? "Variant updated" : "Variant added",
        description: wasEditing
          ? `Variant ${variantSku} (${variantLabel}) was updated.`
          : `Variant ${variantSku} (${variantLabel}) was added.`,
      });
    } catch (err) {
      logActionError("Save variant failed", err);
      setFeedback({
        tone: "error",
        title: "Could not save variant",
        description:
          "We couldn't save this variant right now. Please try again.",
      });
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

  const handleDeleteVariant = (variant) => {
    setVariantToDelete(variant);
  };

  const handleConfirmDeleteVariant = async () => {
    const variant = variantToDelete;
    setVariantToDelete(null);
    if (!variant) return;

    setVariantBusy(true);
    setVariantMessage("");

    try {
      await deleteVariant(variant.id);
      setVariants((current) => current.filter((item) => item.id !== variant.id));
      await reloadProducts();
      queueFeedback({
        title: "Variant deleted",
        description: `Variant ${variant.sku} was removed from this product.`,
      });
    } catch (err) {
      logActionError("Delete variant failed", err);
      queueFeedback({
        tone: "error",
        title: "Could not delete variant",
        description:
          "We couldn't delete this variant right now. Please try again.",
      });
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
      if (imageInputRef.current) imageInputRef.current.value = "";
      await refreshImages();
      await reloadProducts();
      setFeedback({
        title: "Image uploaded",
        description: "The product image was added.",
      });
    } catch (err) {
      logActionError("Upload image failed", err);
      setFeedback({
        tone: "error",
        title: "Could not upload image",
        description:
          "We couldn't upload this image right now. Please try again.",
      });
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
      await reloadProducts();
      setFeedback({
        title: "Primary image updated",
        description: "The selected image is now the product's primary image.",
      });
    } catch (err) {
      logActionError("Update primary image failed", err);
      setFeedback({
        tone: "error",
        title: "Could not update primary image",
        description:
          "We couldn't update the primary image right now. Please try again.",
      });
    } finally {
      setImageBusy(false);
    }
  };

  const handleDeleteImage = (image) => {
    setImageToDelete(image);
  };

  const handleConfirmDeleteImage = async () => {
    const image = imageToDelete;
    setImageToDelete(null);
    if (!image) return;

    setImageBusy(true);
    setImageMessage("");

    try {
      await deleteImage(image.id);
      await refreshImages();
      await reloadProducts();
      queueFeedback({
        title: "Image deleted",
        description: "The image was removed from this product.",
      });
    } catch (err) {
      logActionError("Delete image failed", err);
      queueFeedback({
        tone: "error",
        title: "Could not delete image",
        description:
          "We couldn't delete this image right now. Please try again.",
      });
    } finally {
      setImageBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Products"
        description="Manage the catalog, variants, and product images."
      >
        <Button onClick={openCreate}>
          <Plus /> Add product
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Variants</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && <TableRowsSkeleton columns={6} rows={6} />}
              {!loading && error && (
                <TableRow>
                  <TableCell colSpan={6} className="text-red-600">
                    {error}
                  </TableCell>
                </TableRow>
              )}
              {!loading && !error && products.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground">
                    No products yet. Add one to get started.
                  </TableCell>
                </TableRow>
              )}
              {!loading &&
                products.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    <p className="font-medium">{product.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {product.slug}
                    </p>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {product.category?.name}
                  </TableCell>
                  <TableCell>{formatCurrency(product.price)}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {product.variants?.length ?? 0}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={product.status} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEdit(product)}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setSelectedProductId(product.id)}
                      >
                        <Settings2 />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleToggleStatus(product)}
                      >
                        {product.status === "ACTIVE" ? "Deactivate" : "Activate"}
                      </Button>
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-red-600"
                          onClick={() => handleDeleteProduct(product)}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <PaginationBar
        pagination={pagination}
        onPageChange={setPage}
        loading={loading}
        itemLabel="products"
        className="mt-4"
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingProductId ? "Edit product" : "Add product"}
            </DialogTitle>
            <DialogDescription>
              Basic details. Add variants and images after saving.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleProductSubmit} className="space-y-4">
            <div>
              <Label>Category</Label>
              <Select
                value={productForm.categoryId}
                onValueChange={(value) =>
                  setProductForm({ ...productForm, categoryId: value })
                }
              >
                <SelectTrigger className="mt-1 w-full">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={String(category.id)}>
                      {category.name}
                      {!category.isActive ? " (inactive)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="product-name">Name</Label>
              <Input
                id="product-name"
                className="mt-1"
                placeholder="Oversized Black Shirt"
                value={productForm.name}
                onChange={(event) =>
                  setProductForm({ ...productForm, name: event.target.value })
                }
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="product-price">Price</Label>
                <Input
                  id="product-price"
                  type="number"
                  min={0}
                  step="0.01"
                  className="mt-1"
                  value={productForm.price}
                  onChange={(event) =>
                    setProductForm({
                      ...productForm,
                      price: event.target.value,
                    })
                  }
                />
              </div>
              <div>
                <Label>Status</Label>
                <Select
                  value={productForm.status}
                  onValueChange={(value) =>
                    setProductForm({ ...productForm, status: value })
                  }
                >
                  <SelectTrigger className="mt-1 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="INACTIVE">Inactive</SelectItem>
                    <SelectItem value="ARCHIVED">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="product-slug">
                Slug <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="product-slug"
                className="mt-1"
                value={productForm.slug}
                onChange={(event) =>
                  setProductForm({ ...productForm, slug: event.target.value })
                }
              />
            </div>

            <div>
              <Label htmlFor="product-description">Description</Label>
              <Textarea
                id="product-description"
                className="mt-1"
                rows={3}
                value={productForm.description}
                onChange={(event) =>
                  setProductForm({
                    ...productForm,
                    description: event.target.value,
                  })
                }
              />
            </div>

            {productError && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
                {productError}
              </p>
            )}

            <DialogFooter>
              <Button type="submit" disabled={productBusy}>
                {productBusy
                  ? "Saving..."
                  : editingProductId
                    ? "Save changes"
                    : "Add product"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Sheet
        open={selectedProductId !== null}
        onOpenChange={(open) => {
          if (!open) closeManage();
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>{selectedProduct?.name}</SheetTitle>
            <SheetDescription>
              Manage variants and images for this product.
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-8 px-4 pb-8">
            <section>
              <h3 className="font-semibold">Variants</h3>

              <form onSubmit={handleVariantSubmit} className="mt-3 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    placeholder="SKU"
                    value={variantForm.sku}
                    onChange={(event) =>
                      setVariantForm({ ...variantForm, sku: event.target.value })
                    }
                  />
                  <Input
                    placeholder="Size"
                    value={variantForm.size}
                    onChange={(event) =>
                      setVariantForm({ ...variantForm, size: event.target.value })
                    }
                  />
                  <Input
                    placeholder="Color"
                    value={variantForm.color}
                    onChange={(event) =>
                      setVariantForm({
                        ...variantForm,
                        color: event.target.value,
                      })
                    }
                  />
                  <Input
                    type="number"
                    min={0}
                    placeholder="Stock"
                    value={variantForm.stock}
                    onChange={(event) =>
                      setVariantForm({
                        ...variantForm,
                        stock: event.target.value,
                      })
                    }
                  />
                  <Input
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
                  <p className="text-sm text-muted-foreground">
                    {variantMessage}
                  </p>
                )}

                <div className="flex gap-2">
                  <Button type="submit" size="sm" disabled={variantBusy}>
                    {editingVariantId ? "Update variant" : "Add variant"}
                  </Button>
                  {editingVariantId && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={resetVariantForm}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </form>

              <div className="mt-4 space-y-2">
                {variants.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No variants yet.
                  </p>
                )}
                {variants.map((variant) => (
                  <div
                    key={variant.id}
                    className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                  >
                    <div>
                      <p className="font-medium">
                        {variant.size} / {variant.color}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {variant.sku} · {variant.stock} in stock
                        {variant.priceOverride
                          ? ` · ${formatCurrency(variant.priceOverride)}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleEditVariant(variant)}
                      >
                        <Pencil />
                      </Button>
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-red-600"
                          onClick={() => handleDeleteVariant(variant)}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <Separator />

            <section>
              <h3 className="font-semibold">Images</h3>

              <form onSubmit={handleImageUpload} className="mt-3 space-y-3">
                <Input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(event) =>
                    setImageFile(event.target.files?.[0] ?? null)
                  }
                />
                <Input
                  placeholder="Alt text (optional)"
                  value={imageAlt}
                  onChange={(event) => setImageAlt(event.target.value)}
                />
                {imageMessage && (
                  <p className="text-sm text-muted-foreground">
                    {imageMessage}
                  </p>
                )}
                <Button type="submit" size="sm" disabled={imageBusy}>
                  <ImagePlus /> {imageBusy ? "Uploading..." : "Upload image"}
                </Button>
              </form>

              <div className="mt-4 grid grid-cols-3 gap-3">
                {images.map((image) => (
                  <div
                    key={image.id}
                    className="overflow-hidden rounded-md border"
                  >
                    <img
                      src={optimizeImage(image.imageUrl, { width: 200 })}
                      alt={image.altText || ""}
                      loading="lazy"
                      decoding="async"
                      className="h-24 w-full object-cover"
                    />
                    <div className="space-y-1 p-2 text-xs">
                      {image.isPrimary && (
                        <Badge variant="secondary" className="mb-1">
                          Primary
                        </Badge>
                      )}
                      <button
                        type="button"
                        onClick={() => handlePrimaryImage(image)}
                        disabled={imageBusy}
                        className="block text-muted-foreground underline"
                      >
                        Set primary
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteImage(image)}
                          disabled={imageBusy}
                          className="block text-red-600 underline"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {images.length === 0 && (
                  <p className="col-span-3 text-sm text-muted-foreground">
                    No images yet.
                  </p>
                )}
              </div>
            </section>
          </div>
        </SheetContent>
      </Sheet>

      <FeedbackAlertDialog
        open={Boolean(feedback)}
        onOpenChange={(open) => {
          if (!open) setFeedback(null);
        }}
        tone={feedback?.tone ?? "success"}
        title={feedback?.title ?? ""}
        description={feedback?.description}
        actionLabel="OK"
      />

      <FeedbackAlertDialog
        open={Boolean(productToDelete)}
        onOpenChange={(open) => {
          if (!open) setProductToDelete(null);
        }}
        tone="danger"
        title="Delete this product?"
        description={
          productToDelete
            ? `Delete "${productToDelete.name}"? Its variants and images will also be removed. This cannot be undone.`
            : ""
        }
        actionLabel="Delete product"
        onAction={handleConfirmDeleteProduct}
        secondaryLabel="Keep product"
      />

      <FeedbackAlertDialog
        open={Boolean(variantToDelete)}
        onOpenChange={(open) => {
          if (!open) setVariantToDelete(null);
        }}
        tone="danger"
        title="Delete this variant?"
        description={
          variantToDelete
            ? `Delete variant ${variantToDelete.sku} (${variantToDelete.size}/${variantToDelete.color})? This cannot be undone.`
            : ""
        }
        actionLabel="Delete variant"
        onAction={handleConfirmDeleteVariant}
        secondaryLabel="Keep variant"
      />

      <FeedbackAlertDialog
        open={Boolean(imageToDelete)}
        onOpenChange={(open) => {
          if (!open) setImageToDelete(null);
        }}
        tone="danger"
        title="Delete this image?"
        description="This image will be removed from the product. This cannot be undone."
        actionLabel="Delete image"
        onAction={handleConfirmDeleteImage}
        secondaryLabel="Keep image"
      />
    </div>
  );
}
