import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getProductBySlug } from "../services/catalogService";
import { addCartItem } from "../services/commerceService";
import { createReview, getReviews } from "../services/reviewService";
import { formatCurrency, formatDate, getErrorMessage } from "../utils/format";

function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [cartBusy, setCartBusy] = useState(false);
  const [cartMessage, setCartMessage] = useState("");

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewSuccess, setReviewSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;

    getProductBySlug(slug)
      .then((response) => {
        if (!cancelled) {
          const data = response.data.data;
          setProduct(data);
          const variants = data.variants ?? [];
          setSize(variants[0]?.size ?? "");
          setColor(variants[0]?.color ?? "");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Product not found."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const loadReviews = async (productId) => {
    const response = await getReviews({ productId });
    setReviews(response.data.data);
  };

  useEffect(() => {
    const productId = product?.id;

    if (!productId) return;

    let cancelled = false;

    getReviews({ productId })
      .then((response) => {
        if (!cancelled) setReviews(response.data.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setReviewError(getErrorMessage(err, "Failed to load reviews."));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [product?.id]);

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

  const handleAddToCart = async () => {
    setCartMessage("");
    setCartBusy(true);

    try {
      if (!selectedVariant) {
        setCartMessage("Please select an available size and color.");
        return;
      }

      await addCartItem({ variantId: selectedVariant.id, quantity });
      setCartMessage("Added to cart.");
      navigate("/cart");
    } catch (err) {
      setCartMessage(getErrorMessage(err, "Failed to add item to cart."));
    } finally {
      setCartBusy(false);
    }
  };

  const handleReviewSubmit = async (event) => {
    event.preventDefault();
    setReviewError("");
    setReviewSuccess("");
    setReviewBusy(true);

    try {
      await createReview({ productId: product.id, rating, comment });
      await loadReviews(product.id);
      setComment("");
      setReviewSuccess("Thank you for your review.");
    } catch (err) {
      setReviewError(
        getErrorMessage(err, "You can review this product after delivery."),
      );
    } finally {
      setReviewBusy(false);
    }
  };

  if (loading) return <p className="text-stone-500">Loading product...</p>;
  if (error) return <p className="text-red-600">{error}</p>;
  if (!product) return null;

  const primaryImage =
    product.images?.find((item) => item.isPrimary) ?? product.images?.[0];

  return (
    <section>
      <Link to="/shop" className="text-sm text-stone-500 hover:text-stone-900">
        ← Back to shop
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        <div>
          <div className="aspect-square overflow-hidden rounded-xl bg-stone-100">
            {primaryImage ? (
              <img
                src={primaryImage.imageUrl}
                alt={primaryImage.altText || product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-stone-400">
                No image available
              </div>
            )}
          </div>

          {product.images?.length > 1 && (
            <div className="mt-3 flex gap-2">
              {product.images.map((image) => (
                <img
                  key={image.id}
                  src={image.imageUrl}
                  alt={image.altText || product.name}
                  className="h-16 w-16 rounded border border-stone-200 object-cover"
                />
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="text-xs uppercase tracking-wide text-stone-400">
            {product.category?.name}
          </p>
          <h1 className="mt-1 text-3xl font-bold">{product.name}</h1>
          <p className="mt-3 text-2xl font-semibold">
            {formatCurrency(product.price)}
          </p>
          <p className="mt-4 whitespace-pre-line text-sm text-stone-600">
            {product.description || "No description provided."}
          </p>

          <div className="mt-6 space-y-4">
            <div>
              <p className="mb-2 text-sm font-medium">Size</p>
              <div className="flex flex-wrap gap-2">
                {sizes.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setSize(item)}
                    className={`rounded border px-3 py-2 text-sm ${
                      size === item
                        ? "border-neutral-950 bg-neutral-950 text-white"
                        : "border-stone-300 hover:border-stone-800"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">Color</p>
              <div className="flex flex-wrap gap-2">
                {colors.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setColor(item)}
                    className={`rounded border px-3 py-2 text-sm ${
                      color === item
                        ? "border-neutral-950 bg-neutral-950 text-white"
                        : "border-stone-300 hover:border-stone-800"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">Quantity</p>
              <input
                type="number"
                min={1}
                max={selectedVariant?.stock ?? 1}
                value={quantity}
                onChange={(event) =>
                  setQuantity(Math.max(1, Number(event.target.value) || 1))
                }
                className="w-24 rounded-md border border-stone-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-stone-400">
                {selectedVariant
                  ? `${selectedVariant.stock} in stock`
                  : "Variant unavailable"}
              </p>
            </div>

            {cartMessage && (
              <p className="rounded-md bg-stone-100 px-3 py-2 text-sm text-stone-700">
                {cartMessage}
              </p>
            )}

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={cartBusy || !selectedVariant}
              className="w-full rounded-md bg-neutral-950 px-6 py-3 text-sm font-semibold text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {cartBusy ? "Adding..." : "Add to cart"}
            </button>
          </div>
        </div>
      </div>

      <div className="mt-12 border-t border-stone-200 pt-8">
        <h2 className="text-xl font-semibold">Reviews</h2>

        <form
          onSubmit={handleReviewSubmit}
          className="mt-4 max-w-lg rounded-lg border border-stone-200 p-4"
        >
          <h3 className="font-medium">Leave a review</h3>
          <p className="mt-1 text-xs text-stone-500">
            Available after your order is delivered.
          </p>

          <div className="mt-3 flex items-center gap-2">
            <span className="text-sm">Rating</span>
            <select
              value={rating}
              onChange={(event) => setRating(Number(event.target.value))}
              className="rounded border border-stone-300 px-2 py-1 text-sm"
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value} value={value}>
                  {value} ★
                </option>
              ))}
            </select>
          </div>

          <textarea
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            rows={3}
            placeholder="Share your experience..."
            className="mt-3 w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
          />

          {reviewError && (
            <p className="mt-2 text-sm text-red-600">{reviewError}</p>
          )}
          {reviewSuccess && (
            <p className="mt-2 text-sm text-green-600">{reviewSuccess}</p>
          )}

          <button
            type="submit"
            disabled={reviewBusy}
            className="mt-3 rounded-md bg-neutral-950 px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            {reviewBusy ? "Submitting..." : "Submit review"}
          </button>
        </form>

        <div className="mt-6 space-y-4">
          {reviews.length === 0 ? (
            <p className="text-sm text-stone-500">No reviews yet.</p>
          ) : (
            reviews.map((review) => (
              <div
                key={review.id}
                className="rounded-lg border border-stone-200 p-4"
              >
                <div className="flex items-center justify-between">
                  <p className="font-medium">{review.user?.name}</p>
                  <p className="text-sm text-amber-600">
                    {"★".repeat(review.rating)}
                    {"☆".repeat(5 - review.rating)}
                  </p>
                </div>
                <p className="mt-2 text-sm text-stone-600">{review.comment}</p>
                <p className="mt-2 text-xs text-stone-400">
                  {formatDate(review.createdAt)}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

export default ProductDetailPage;
