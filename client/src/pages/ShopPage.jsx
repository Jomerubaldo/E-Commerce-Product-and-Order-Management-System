import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Filter, SearchX, SlidersHorizontal, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import ProductCard from "../components/store/ProductCard";
import PaginationBar from "../components/PaginationBar";
import {
  FilterPanelSkeleton,
  ProductGridSkeleton,
} from "../components/skeletons/StoreSkeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getPublicCategories, getProducts } from "../services/catalogService";
import { useAuthStore } from "../store/authStore";
import { getErrorMessage } from "../utils/format";

const PAGE_SIZE = 12;

const sortOptions = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name-asc", label: "Name: A to Z" },
  { value: "name-desc", label: "Name: Z to A" },
];

const pricePresets = [
  { label: "All prices", min: "", max: "" },
  { label: "Under ₱1,000", min: "", max: "999" },
  { label: "₱1,000 – ₱1,499", min: "1000", max: "1499" },
  { label: "₱1,500 & above", min: "1500", max: "" },
];

const sanitizePriceInput = (value) => value.replace(/\D/g, "");

const formatPeso = (value) =>
  value === "" ? "Any" : `₱${Number(value).toLocaleString("en-PH")}`;

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get("category") ?? "";
  const search = searchParams.get("search") ?? "";

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");

  const [sort, setSort] = useState("newest");
  const token = useAuthStore((state) => state.token);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [priceDraft, setPriceDraft] = useState({ min: "", max: "" });
  const [priceError, setPriceError] = useState("");
  // Track the page together with the active category/search so a URL change
  // (header search or category link) always starts back at page 1 without an
  // extra render or a stale page request.
  const queryKey = `${category}|${search}`;
  const [pageState, setPageState] = useState({ key: queryKey, page: 1 });

  // Storefront filters live in the URL. When they change, reset to page 1
  // before the fetch effect runs so a stale page cannot hide results.
  if (pageState.key !== queryKey) {
    setPageState({ key: queryKey, page: 1 });
  }

  const page = pageState.key === queryKey ? pageState.page : 1;
  const setPage = (nextPage) => setPageState({ key: queryKey, page: nextPage });

  const requestKey = `${queryKey}|${sort}|${inStockOnly}|${minPrice}|${maxPrice}|${page}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;

    getPublicCategories()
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

    getProducts({
      category: category || undefined,
      search: search || undefined,
      inStock: inStockOnly ? "true" : undefined,
      minPrice: minPrice || undefined,
      maxPrice: maxPrice || undefined,
      sort,
      page,
      limit: PAGE_SIZE,
    })
      .then((response) => {
        if (!cancelled) {
          setProducts(response.data.data);
          setPagination(response.data.pagination ?? null);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Failed to load products."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [
    category,
    search,
    inStockOnly,
    minPrice,
    maxPrice,
    sort,
    page,
    requestKey,
  ]);

  const activeCategory = categories.find((item) => item.slug === category);

  const updateCategory = (slug) => {
    const next = new URLSearchParams(searchParams);
    if (slug) next.set("category", slug);
    else next.delete("category");
    setSearchParams(next);
    setPage(1);
  };

  const applyPriceRange = (nextMin = priceDraft.min, nextMax = priceDraft.max) => {
    const cleanMin = sanitizePriceInput(String(nextMin ?? ""));
    const cleanMax = sanitizePriceInput(String(nextMax ?? ""));
    const minValue = cleanMin === "" ? null : Number(cleanMin);
    const maxValue = cleanMax === "" ? null : Number(cleanMax);

    if (minValue !== null && maxValue !== null && minValue > maxValue) {
      setPriceError("Minimum price cannot be higher than maximum price.");
      return;
    }

    setPriceError("");
    setMinPrice(minValue === null ? "" : String(minValue));
    setMaxPrice(maxValue === null ? "" : String(maxValue));
    setPriceDraft({
      min: minValue === null ? "" : String(minValue),
      max: maxValue === null ? "" : String(maxValue),
    });
    setPage(1);
  };

  const applyPricePreset = (preset) => {
    setPriceError("");
    setPriceDraft({ min: preset.min, max: preset.max });
    setMinPrice(preset.min);
    setMaxPrice(preset.max);
    setPage(1);
  };

  const clearFilters = () => {
    setSearchParams({});
    setInStockOnly(false);
    setMinPrice("");
    setMaxPrice("");
    setPriceDraft({ min: "", max: "" });
    setPriceError("");
    setSort("newest");
    setPage(1);
  };

  const hasFilters =
    category || search || inStockOnly || minPrice || maxPrice || sort !== "newest";

  const filterPanel = (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold">Category</h3>
        <div className="mt-3 space-y-1">
          <button
            type="button"
            onClick={() => updateCategory("")}
            className={`block w-full rounded-md px-3 py-2 text-left text-sm ${
              !category
                ? "bg-foreground text-background"
                : "hover:bg-muted"
            }`}
          >
            All products
          </button>
          {categories.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => updateCategory(item.slug)}
              className={`block w-full rounded-md px-3 py-2 text-left text-sm ${
                category === item.slug
                  ? "bg-foreground text-background"
                  : "hover:bg-muted"
              }`}
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold">Availability</h3>
        <Button
          type="button"
          variant={inStockOnly ? "default" : "outline"}
          size="sm"
          className="mt-3 w-full justify-start"
          onClick={() => {
            setInStockOnly((value) => !value);
            setPage(1);
          }}
        >
          In stock only
        </Button>
      </div>

      <div>
        <h3 className="text-sm font-semibold">Price range</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {pricePresets.map((preset) => {
            const active =
              preset.min === minPrice && preset.max === maxPrice;

            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPricePreset(preset)}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs transition-colors ${
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="min-price"
              className="text-xs font-medium text-muted-foreground"
            >
              Minimum price (₱)
            </label>
            <Input
              id="min-price"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              placeholder="e.g. 500"
              className="mt-1"
              value={priceDraft.min}
              onChange={(event) => {
                setPriceDraft((current) => ({
                  ...current,
                  min: sanitizePriceInput(event.target.value),
                }));
                setPriceError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") applyPriceRange();
              }}
            />
          </div>
          <div>
            <label
              htmlFor="max-price"
              className="text-xs font-medium text-muted-foreground"
            >
              Maximum price (₱)
            </label>
            <Input
              id="max-price"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              placeholder="e.g. 1000"
              className="mt-1"
              value={priceDraft.max}
              onChange={(event) => {
                setPriceDraft((current) => ({
                  ...current,
                  max: sanitizePriceInput(event.target.value),
                }));
                setPriceError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") applyPriceRange();
              }}
            />
          </div>
        </div>

        {priceError && (
          <p className="mt-2 text-xs text-red-600" role="alert">
            {priceError}
          </p>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3 w-full"
          onClick={() => applyPriceRange()}
        >
          Apply price
        </Button>

        {(minPrice || maxPrice) && (
          <p className="mt-2 text-xs text-muted-foreground">
            Price: {formatPeso(minPrice)} – {formatPeso(maxPrice)}
          </p>
        )}
      </div>

      {hasFilters && (
        <Button variant="ghost" className="w-full" onClick={clearFilters}>
          <X /> Clear filters
        </Button>
      )}
    </div>
  );

  return (
    <div>
      <nav className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
        {!token && (
          <>
            <Link to="/" className="hover:text-foreground">
              Home
            </Link>
            <span>/</span>
          </>
        )}
        {activeCategory ? (
          <>
            <Link to="/shop" className="hover:text-foreground">
              Shop
            </Link>
            <span>/</span>
            <span className="text-foreground">{activeCategory.name}</span>
          </>
        ) : (
          <span className="text-foreground">Shop</span>
        )}
      </nav>

      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {activeCategory?.name ?? "All products"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {search
              ? `Results for “${search}”`
              : activeCategory?.description ||
                "Browse the full collection and filter by category, price, and availability to find your next favorite piece."}
          </p>
        </div>
        <div className="text-sm text-muted-foreground">
          {loading ? (
            <Skeleton className="h-4 w-20" />
          ) : (
            <>
              {pagination?.total ?? products.length} product
              {(pagination?.total ?? products.length) === 1 ? "" : "s"}
            </>
          )}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <Card>
            <CardContent className="pt-6">
              {loading ? <FilterPanelSkeleton /> : filterPanel}
            </CardContent>
          </Card>
        </aside>

        <div>
          <div className="mb-4 flex items-center gap-2">
            <div className="lg:hidden">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Filter /> Filters
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-80">
                  <SheetHeader>
                    <SheetTitle className="flex items-center gap-2">
                      <SlidersHorizontal className="size-4" /> Filters
                    </SheetTitle>
                  </SheetHeader>
                  <div className="mt-6 px-4">
                    {loading ? <FilterPanelSkeleton /> : filterPanel}
                  </div>
                </SheetContent>
              </Sheet>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <span className="hidden text-sm text-muted-foreground sm:inline">
                Sort by
              </span>
              <Select
                value={sort}
                onValueChange={(value) => {
                  setSort(value);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sortOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {search && (
            <Badge variant="secondary" className="mb-4">
              Searching: {search}
            </Badge>
          )}

          {loading && (
            <ProductGridSkeleton
              count={PAGE_SIZE}
              className="grid grid-cols-2 gap-4 sm:gap-6 xl:grid-cols-3"
            />
          )}

          {!loading && error && (
            <Card>
              <CardContent className="py-12 text-center text-sm text-red-600">
                {error}
              </CardContent>
            </Card>
          )}

          {!loading && !error && products.length === 0 && (
            <Card>
              <CardContent className="flex flex-col items-center py-16 text-center">
                <SearchX className="size-10 text-muted-foreground" />
                <p className="mt-3 font-medium">
                  No products match your filters yet
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try a different category, widen your price range, or clear
                  your filters to see more styles.
                </p>
                <Button variant="outline" className="mt-4" onClick={clearFilters}>
                  Clear filters
                </Button>
              </CardContent>
            </Card>
          )}

          {!loading && !error && products.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-4 sm:gap-6 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              <PaginationBar
                pagination={pagination}
                onPageChange={setPage}
                loading={loading}
                itemLabel="products"
                className="mt-8"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
