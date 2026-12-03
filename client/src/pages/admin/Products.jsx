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
import { formatCurrency, getErrorMessage } from "../../utils/format";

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
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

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

  useEffect(() => {
    let cancelled = false;

    getCategories(true)
      .then((response) => {
        if (!cancelled) setCategories(response.data.data);
      })
      .catch(() => {});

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
        if (!cancelled) setError(getErrorMessage(err, "Failed to load products."));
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
          setVariantMessage(
            getErrorMessage(err, "Failed to load product details."),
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

    try {
      const payload = {
        name: productForm.name.trim(),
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
        setMessage("Product updated.");
      } else {
        await createProduct(payload);
        setMessage("Product created.");
      }

      setDialogOpen(false);
      setProductForm(emptyProduct);
      setEditingProductId(null);
      await loadProducts();
    } catch (err) {
      setProductError(getErrorMessage(err, "Failed to save product."));
    } finally {
      setProductBusy(false);
    }
  };

  const handleToggleStatus = async (product) => {
    setMessage("");

    try {
      await updateProduct(product.id, {
        status: product.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
      });
      await loadProducts();
    } catch (err) {
      setMessage(getErrorMessage(err, "Failed to update product status."));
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

    setMessage("");

    try {
      await deleteProduct(product.id);
      if (selectedProductId === product.id) closeManage();
      await loadProducts();
      setMessage("Product deleted.");
    } catch (err) {
      setMessage(getErrorMessage(err, "Failed to delete product."));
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
      await loadProducts();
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
      await loadProducts();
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
      if (imageInputRef.current) imageInputRef.current.value = "";
      await refreshImages();
      await loadProducts();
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
      await loadProducts();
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
      await loadProducts();
      setImageMessage("Image deleted.");
    } catch (err) {
      setImageMessage(getErrorMessage(err, "Failed to delete image."));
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

      {message && (
        <p className="mb-4 rounded-md bg-muted px-3 py-2 text-sm">{message}</p>
      )}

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
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-red-600"
                        onClick={() => handleDeleteProduct(product)}
                      >
                        <Trash2 />
                      </Button>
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
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={productBusy}>
                {productBusy
                  ? "Saving..."
                  : editingProductId
                    ? "Save changes"
                    : "Add product"}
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
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-red-600"
                        onClick={() => handleDeleteVariant(variant)}
                      >
                        <Trash2 />
                      </Button>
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
                  <p className="col-span-3 text-sm text-muted-foreground">
                    No images yet.
                  </p>
                )}
              </div>
            </section>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
