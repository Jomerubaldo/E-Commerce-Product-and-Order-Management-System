import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Check,
  ImageOff,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import ProductCard from "../components/store/ProductCard";
import QuantityStepper from "../components/store/QuantityStepper";
import RatingStars from "../components/store/RatingStars";
import FeedbackAlertDialog from "../components/FeedbackAlertDialog";
import { getProductBySlug, getProducts } from "../services/catalogService";
import { addCartItem } from "../services/commerceService";
import { createReview, getReviews } from "../services/reviewService";
import { useCartStore } from "../store/cartStore";
import { useAuthStore } from "../store/authStore";
import { formatCurrency, formatDate } from "../utils/format";
import { logActionError } from "../utils/logger";
import { optimizeImage } from "../utils/cloudinary";
import { ProductDetailSkeleton } from "../components/skeletons/StoreSkeletons";
import { cn } from "cn";

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const refreshCart = useCartStore((state) => state.refresh);
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const isRestrictedAccount = ["ADMIN", "STAFF"].includes(user?.role);

  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [related, setRelated] = useState([]);
  const [loadedSlug, setLoadedSlug] = useState("");
  const [error, setError] = useState("");

  const loading = loadedSlug !== slug;

  const [selectedImage, setSelectedImage] = useState("");
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [cartBusy, setCartBusy] = useState(false);
  const [cartMessage, setCartMessage] = useState("");
  const [cartAdded, setCartAdded] = useState(null);
  const [cartError, setCartError] = useState(null);

  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewFailureOpen, setReviewFailureOpen] = useState(false);
  const [reviewSuccessOpen, setReviewSuccessOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getProductBySlug(slug)
      .then((response) => {
        if (cancelled) return;
        const data = response.data.data;
        setProduct(data);
        setSelectedImage(
          data.images?.find((item) => item.isPrimary)?.imageUrl ??
            data.images?.[0]?.imageUrl ??
            "",
        );
        const variants = data.variants ?? [];
        setSize(variants[0]?.size ?? "");
        setColor(variants[0]?.color ?? "");
        setError("");
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load product failed", err);
          setError("We couldn't load this product right now. Please try again later.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedSlug(slug);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    const productId = product?.id;

    if (!productId) return;

    let cancelled = false;

    getReviews({ productId, limit: 100 })
      .then((response) => {
        if (!cancelled) setReviews(response.data.data);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [product?.id]);

  useEffect(() => {
    const categorySlug = product?.category?.slug;

    if (!categorySlug) return;

    let cancelled = false;

    getProducts({ category: categorySlug })
      .then((response) => {
        if (!cancelled) {
          setRelated(
            response.data.data
              .filter((item) => item.id !== product.id)
              .slice(0, 4),
          );
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [product?.id, product?.category?.slug]);

  const sizes = useMemo(
    () => [...new Set((product?.variants ?? []).map((item) => item.size))],
    [product],
  );
  const colors = useMemo(
    () => [...new Set((product?.variants ?? []).map((item) => item.color))],
    [product],
  );

  const selectedVariant = (product?.variants ?? []).find(
    (item) => item.size === size && item.color === color,
  );

  const averageRating =
    reviews.length > 0
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      : 0;

  const handleAddToCart = async (goToCheckout = false) => {
    if (isRestrictedAccount) {
      setCartMessage(
        "Admin and staff accounts cannot place customer orders. Use the admin panel to manage the store.",
      );
      return;
    }

    if (!token) {
      navigate("/login", {
        state: {
          from: location,
          notice: goToCheckout
            ? "Sign in to buy this item."
            : "Sign in to add items to your cart.",
        },
      });
      return;
    }

    setCartMessage("");
    setCartError(null);
    setCartBusy(true);

    try {
      if (!selectedVariant) {
        setCartMessage("Please select an available size and color.");
        return;
      }

      await addCartItem({ variantId: selectedVariant.id, quantity });
      await refreshCart();

      if (goToCheckout) {
        navigate("/checkout");
        return;
      }

      setCartAdded({
        productName: product.name,
        variant: `${selectedVariant.size}/${selectedVariant.color}`,
        quantity,
      });
    } catch (err) {
      logActionError(goToCheckout ? "Buy now failed" : "Add to cart failed", err);
      setCartError(
        goToCheckout
          ? {
              title: "Could not proceed to checkout",
              description:
                "Something went wrong while preparing your order. Please try again.",
            }
          : {
              title: "Could not add to cart",
              description:
                "Something went wrong while adding this item to your cart. Please try again.",
            },
      );
    } finally {
      setCartBusy(false);
    }
  };

  const handleReviewSubmit = async (event) => {
    event.preventDefault();
    setReviewBusy(true);

    try {
      await createReview({
        productId: product.id,
        rating: Number(rating),
        comment: comment.trim() || undefined,
      });
      const response = await getReviews({ productId: product.id, limit: 100 });
      setReviews(response.data.data);
      setComment("");
      setReviewSuccessOpen(true);
    } catch (err) {
      logActionError("Submit review failed", err);
      setReviewFailureOpen(true);
    } finally {
      setReviewBusy(false);
    }
  };

  if (loading) {
    return <ProductDetailSkeleton />;
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-16 text-center">
          <p className="text-red-600">{error}</p>
          <Button asChild variant="outline" className="mt-4">
            <Link to="/shop">Back to shop</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!product) return null;

  const inStock = (selectedVariant?.stock ?? 0) > 0;

  return (
    <div>
      <nav className="mb-6 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {!token && (
          <>
            <Link to="/" className="hover:text-foreground">
              Home
            </Link>
            <span>/</span>
          </>
        )}
        <Link to="/shop" className="hover:text-foreground">
          Shop
        </Link>
        {product.category?.name && (
          <>
            <span>/</span>
            <Link
              to={`/shop?category=${product.category.slug}`}
              className="hover:text-foreground"
            >
              {product.category.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-foreground">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="aspect-[4/5] overflow-hidden rounded-xl border bg-muted">
            {selectedImage ? (
              <img
                src={optimizeImage(selectedImage, { width: 1000 })}
                alt={product.name}
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <ImageOff className="size-10" />
              </div>
            )}
          </div>

          {product.images?.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {product.images.map((image) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => setSelectedImage(image.imageUrl)}
                  className={cn(
                    "size-20 shrink-0 overflow-hidden rounded-md border-2",
                    selectedImage === image.imageUrl
                      ? "border-foreground"
                      : "border-transparent",
                  )}
                >
                  <img
                    src={optimizeImage(image.imageUrl, { width: 200 })}
                    alt={image.altText || product.name}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">{product.category?.name}</Badge>
            {inStock ? (
              <Badge className="bg-emerald-600">In stock</Badge>
            ) : (
              <Badge variant="secondary">Out of stock</Badge>
            )}
          </div>

          <h1 className="mt-3 text-3xl font-bold tracking-tight">
            {product.name}
          </h1>

          <div className="mt-2 flex items-center gap-2">
            <RatingStars rating={averageRating} />
            <span className="text-sm text-muted-foreground">
              {reviews.length > 0
                ? `${averageRating.toFixed(1)} · ${reviews.length} review${reviews.length === 1 ? "" : "s"}`
                : "No reviews yet"}
            </span>
          </div>

          <p className="mt-4 text-3xl font-semibold">
            {formatCurrency(
              selectedVariant?.priceOverride ?? product.price,
            )}
          </p>

          <p className="mt-4 whitespace-pre-line text-sm text-muted-foreground">
            {product.description || "No description provided."}
          </p>

          <Separator className="my-6" />

          <div className="space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-medium">Size</p>
                <span className="text-xs text-muted-foreground">
                  {selectedVariant
                    ? `${selectedVariant.stock} available`
                    : "Select size & color"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {sizes.map((item) => (
                  <Button
                    key={item}
                    type="button"
                    variant={size === item ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSize(item)}
                  >
                    {item}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">Color</p>
              <div className="flex flex-wrap gap-2">
                {colors.map((item) => (
                  <Button
                    key={item}
                    type="button"
                    variant={color === item ? "default" : "outline"}
                    size="sm"
                    onClick={() => setColor(item)}
                  >
                    {color === item && <Check />}
                    {item}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">Quantity</p>
              <QuantityStepper
                value={quantity}
                onChange={setQuantity}
                max={selectedVariant?.stock || 1}
                disabled={!selectedVariant}
              />
            </div>

            {cartMessage && (
              <p className="rounded-md bg-muted px-3 py-2 text-sm">
                {cartMessage}
              </p>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              {isRestrictedAccount ? (
                <p className="flex-1 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
                  You are signed in with an admin or staff account. Customer
                  ordering is disabled — manage products and orders from the
                  admin panel.
                </p>
              ) : (
                <>
                  <Button
                    size="lg"
                    className="flex-1"
                    disabled={cartBusy || !inStock}
                    onClick={() => handleAddToCart(false)}
                  >
                    <ShoppingBag /> {cartBusy ? "Adding..." : "Add to cart"}
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="flex-1"
                    disabled={cartBusy || !inStock}
                    onClick={() => handleAddToCart(true)}
                  >
                    Buy now
                  </Button>
                </>
              )}
            </div>

            <div className="grid gap-3 rounded-lg border p-4 text-sm sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <Truck className="size-4 text-muted-foreground" />
                <span>Free shipping over ₱1,500</span>
              </div>
              <div className="flex items-center gap-2">
                <RotateCcw className="size-4 text-muted-foreground" />
                <span>7-day returns</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-muted-foreground" />
                <span>Secure checkout</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="description" className="mt-12">
        <TabsList>
          <TabsTrigger value="description">Description</TabsTrigger>
          <TabsTrigger value="reviews">Reviews ({reviews.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="description" className="mt-4">
          <Card>
            <CardContent className="prose-sm max-w-none pt-6 text-sm text-muted-foreground">
              {product.description ? (
                <p className="whitespace-pre-line">{product.description}</p>
              ) : (
                <p>No description provided for this product.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reviews" className="mt-4">
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="space-y-4">
              {reviews.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center text-sm text-muted-foreground">
                    No reviews yet. Be the first to review this product.
                  </CardContent>
                </Card>
              ) : (
                reviews.map((review) => (
                  <Card key={review.id}>
                    <CardContent className="pt-6">
                      <div className="flex items-center justify-between">
                        <p className="font-medium">{review.user?.name}</p>
                        <RatingStars rating={review.rating} />
                      </div>
                      {review.comment && (
                        <p className="mt-2 text-sm text-muted-foreground">
                          {review.comment}
                        </p>
                      )}
                      <p className="mt-2 text-xs text-muted-foreground">
                        {formatDate(review.createdAt)}
                      </p>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>

            <Card className="h-fit">
              <CardContent className="pt-6">
                <h3 className="font-semibold">Write a review</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Available after your order is delivered.
                </p>

                {isRestrictedAccount ? (
                  <p className="mt-4 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
                    Admin and staff accounts cannot post product reviews.
                  </p>
                ) : !token ? (
                  <div className="mt-4 space-y-3">
                    <p className="text-sm text-muted-foreground">
                      Sign in to your customer account to share your experience
                      with this product.
                    </p>
                    <Button asChild className="w-full">
                      <Link
                        to="/login"
                        state={{
                          from: location,
                          notice: "Sign in to write a review.",
                        }}
                      >
                        Sign in to write a review
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleReviewSubmit}
                    className="mt-4 space-y-3"
                  >
                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Rating
                      </label>
                      <Select value={rating} onValueChange={setRating}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[5, 4, 3, 2, 1].map((value) => (
                            <SelectItem key={value} value={String(value)}>
                              {value} star{value === 1 ? "" : "s"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <Textarea
                      value={comment}
                      onChange={(event) => setComment(event.target.value)}
                      rows={4}
                      placeholder="Share your experience with this product..."
                    />

                    <Button
                      type="submit"
                      className="w-full"
                      disabled={reviewBusy}
                    >
                      {reviewBusy ? "Submitting..." : "Submit review"}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-4 text-xl font-bold">You may also like</h2>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      <FeedbackAlertDialog
        open={Boolean(cartAdded)}
        onOpenChange={(open) => {
          if (!open) setCartAdded(null);
        }}
        title="Added to cart"
        description={
          cartAdded
            ? `${cartAdded.productName} (${cartAdded.variant}) × ${cartAdded.quantity} was added to your cart.`
            : ""
        }
        actionLabel="View cart"
        onAction={() => {
          setCartAdded(null);
          navigate("/cart");
        }}
        secondaryLabel="Continue shopping"
      />

      <FeedbackAlertDialog
        open={reviewSuccessOpen}
        onOpenChange={setReviewSuccessOpen}
        title="Review submitted"
        description={`Thanks for sharing your experience with ${product?.name ?? "this product"}.`}
        actionLabel="OK"
      />

      <FeedbackAlertDialog
        open={reviewFailureOpen}
        onOpenChange={setReviewFailureOpen}
        tone="error"
        title="Could not submit review"
        description="We couldn't submit your review right now. Please try again."
        actionLabel="OK"
      />

      <FeedbackAlertDialog
        open={Boolean(cartError)}
        onOpenChange={(open) => {
          if (!open) setCartError(null);
        }}
        tone="error"
        title={cartError?.title ?? ""}
        description={cartError?.description}
        actionLabel="OK"
      />
    </div>
  );
}
