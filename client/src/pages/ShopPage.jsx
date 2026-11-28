import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getCategories, getProducts } from "../services/catalogService";
import { formatCurrency, getErrorMessage } from "../utils/format";

function ShopPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    getCategories()
      .then((response) => {
        if (!cancelled) setCategories(response.data.data);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load categories."));
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    getProducts(category ? { category } : {})
      .then((response) => {
        if (!cancelled) {
          setProducts(response.data.data);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to filter products."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [category]);

  return (
    <section>
      <h1 className="text-3xl font-bold">Shop</h1>
      <p className="mt-2 text-stone-500">
        Browse the collection and pick your size and color.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory("")}
          className={`rounded-full border px-4 py-2 text-sm ${
            category === ""
              ? "border-neutral-950 bg-neutral-950 text-white"
              : "border-stone-300 text-stone-600 hover:border-stone-800"
          }`}
        >
          All
        </button>
        {categories.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setCategory(item.slug)}
            className={`rounded-full border px-4 py-2 text-sm ${
              category === item.slug
                ? "border-neutral-950 bg-neutral-950 text-white"
                : "border-stone-300 text-stone-600 hover:border-stone-800"
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>

      {loading && <p className="mt-8 text-sm text-stone-500">Loading products...</p>}
      {!loading && error && (
        <p className="mt-8 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      {!loading && !error && (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.length === 0 ? (
            <p className="text-stone-500">No products found in this category.</p>
          ) : (
            products.map((product) => {
              const image = product.images?.find((item) => item.isPrimary)
                ?? product.images?.[0];

              return (
                <Link
                  key={product.id}
                  to={`/shop/${product.slug}`}
                  className="group overflow-hidden rounded-xl border border-stone-200 bg-white"
                >
                  <div className="aspect-square overflow-hidden bg-stone-100">
                    {image ? (
                      <img
                        src={image.imageUrl}
                        alt={image.altText || product.name}
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-stone-400">
                        No image
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <p className="text-xs uppercase tracking-wide text-stone-400">
                      {product.category?.name}
                    </p>
                    <h2 className="mt-1 font-semibold">{product.name}</h2>
                    <p className="mt-2 font-bold">
                      {formatCurrency(product.price)}
                    </p>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}

export default ShopPage;
