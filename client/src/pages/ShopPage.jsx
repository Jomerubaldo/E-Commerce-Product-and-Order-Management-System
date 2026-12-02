import { useEffect, useMemo, useState } from "react";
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
import {
  FilterPanelSkeleton,
  ProductGridSkeleton,
} from "../components/skeletons/StoreSkeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getPublicCategories, getProducts } from "../services/catalogService";
import { getErrorMessage } from "../utils/format";

const PAGE_SIZE = 12;

const sortOptions = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name", label: "Name: A to Z" },
];

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get("category") ?? "";
  const search = searchParams.get("search") ?? "";

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");

  const requestKey = `${category}|${search}`;
  const loading = loadedKey !== requestKey;

  const [sort, setSort] = useState("newest");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [page, setPage] = useState(1);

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
    const key = `${category}|${search}`;

    getProducts({ category: category || undefined, search: search || undefined })
      .then((response) => {
        if (!cancelled) {
          setProducts(response.data.data);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Failed to load products."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(key);
      });

    return () => {
      cancelled = true;
    };
  }, [category, search]);

  const filtered = useMemo(() => {
    let list = [...products];

    if (inStockOnly) {
      list = list.filter((product) =>
        (product.variants ?? []).some((variant) => variant.stock > 0),
      );
    }

    const min = minPrice === "" ? null : Number(minPrice);
    const max = maxPrice === "" ? null : Number(maxPrice);

    if (min !== null) list = list.filter((p) => Number(p.price) >= min);
    if (max !== null) list = list.filter((p) => Number(p.price) <= max);

    switch (sort) {
      case "price-asc":
        list.sort((a, b) => Number(a.price) - Number(b.price));
        break;
      case "price-desc":
        list.sort((a, b) => Number(b.price) - Number(a.price));
        break;
      case "name":
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
      default:
        break;
    }

    return list;
  }, [products, inStockOnly, minPrice, maxPrice, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const activeCategory = categories.find((item) => item.slug === category);

  const updateCategory = (slug) => {
    const next = new URLSearchParams(searchParams);
    if (slug) next.set("category", slug);
    else next.delete("category");
    setSearchParams(next);
    setPage(1);
  };

  const clearFilters = () => {
    setSearchParams({});
    setInStockOnly(false);
    setMinPrice("");
    setMaxPrice("");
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
        <div className="mt-3 flex items-center gap-2">
          <Input
            type="number"
            min={0}
            placeholder="Min"
            value={minPrice}
            onChange={(event) => {
              setMinPrice(event.target.value);
              setPage(1);
            }}
          />
          <span className="text-muted-foreground">—</span>
          <Input
            type="number"
            min={0}
            placeholder="Max"
            value={maxPrice}
            onChange={(event) => {
              setMaxPrice(event.target.value);
              setPage(1);
            }}
          />
        </div>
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
        <Link to="/" className="hover:text-foreground">
          Home
        </Link>
        <span>/</span>
        <span className="text-foreground">
          {activeCategory?.name ?? "Shop"}
        </span>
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
                "Browse the full JCM Store collection."}
          </p>
        </div>
        <p className="text-sm text-muted-foreground">
          {loading ? (
            <Skeleton className="h-4 w-20" />
          ) : (
            <>
              {filtered.length} product{filtered.length === 1 ? "" : "s"}
            </>
          )}
        </p>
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
              count={9}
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

          {!loading && !error && pageItems.length === 0 && (
            <Card>
              <CardContent className="flex flex-col items-center py-16 text-center">
                <SearchX className="size-10 text-muted-foreground" />
                <p className="mt-3 font-medium">No products found</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try a different category or clear your filters.
                </p>
                <Button variant="outline" className="mt-4" onClick={clearFilters}>
                  Clear filters
                </Button>
              </CardContent>
            </Card>
          )}

          {!loading && !error && pageItems.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-4 sm:gap-6 xl:grid-cols-3">
                {pageItems.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    Page {safePage} of {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={safePage <= 1}
                      onClick={() => setPage(safePage - 1)}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage(safePage + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
