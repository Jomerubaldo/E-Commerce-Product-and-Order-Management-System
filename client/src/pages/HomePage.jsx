import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CreditCard, RotateCcw, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import ProductCard from "../components/store/ProductCard";
import {
  CategoryCardSkeleton,
  ProductGridSkeleton,
} from "../components/skeletons/StoreSkeletons";
import { getPublicCategories, getProducts } from "../services/catalogService";
import heroImage from "../assets/BE LIKE BUTTERFLY, ALWAYS BEAUTIFUL, BUT HARD TO CATCH_.jpeg";

const perks = [
  {
    icon: Truck,
    title: "Free shipping",
    text: "On orders ₱1,500 and above nationwide.",
  },
  {
    icon: RotateCcw,
    title: "7-day returns",
    text: "Changed your mind? Send it back.",
  },
  {
    icon: CreditCard,
    title: "Flexible payment",
    text: "Cash on delivery or GCash.",
  },
];

export default function HomePage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getProducts(), getPublicCategories()])
      .then(([productResponse, categoryResponse]) => {
        if (!cancelled) {
          setProducts(productResponse.data.data);
          setCategories(categoryResponse.data.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-16">
      <section className="grid items-center gap-8 rounded-3xl bg-muted/50 p-6 sm:p-10 lg:grid-cols-2">
        <div>
          <Badge variant="outline" className="mb-4 bg-background">
            New season · 2026
          </Badge>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            Everyday style, made easy.
          </h1>
          <p className="mt-4 max-w-lg text-muted-foreground">
            Shop comfortable tees, standout hoodies, and easy-to-wear bottoms
            made for real life. Quality pieces, honest prices, and delivery
            right to your door.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/shop">
                Shop the collection <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/shop">Browse categories</Link>
            </Button>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl">
          <img
            src={heroImage}
            alt="JCM Store collection"
            className="h-full max-h-105 w-full object-center"
          />
        </div>
      </section>

      <section>
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold">Shop by category</h2>
            <p className="text-sm text-muted-foreground">
              From tees and hoodies to trousers, jackets, and accessories.
            </p>
          </div>
          <Button asChild variant="ghost" className="hidden sm:flex">
            <Link to="/shop">
              View all <ArrowRight />
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {loading &&
            Array.from({ length: 4 }).map((_, index) => (
              <CategoryCardSkeleton key={`category-skeleton-${index}`} />
            ))}
          {categories.slice(0, 4).map((category) => (
            <Link
              key={category.id}
              to={`/shop?category=${category.slug}`}
              className="group rounded-xl border bg-card p-6 transition-colors hover:border-foreground/30"
            >
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Category
              </p>
              <p className="mt-1 text-lg font-semibold group-hover:underline">
                {category.name}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {category.description || "Explore the collection"}
              </p>
            </Link>
          ))}
          {!loading && categories.length === 0 && (
            <p className="col-span-2 text-sm text-muted-foreground md:col-span-4">
              Categories will appear here once the admin adds them.
            </p>
          )}
        </div>
      </section>

      <section>
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold">New arrivals</h2>
            <p className="text-sm text-muted-foreground">
              Fresh styles just added — find your next everyday favorite.
            </p>
          </div>
          <Button asChild variant="ghost" className="hidden sm:flex">
            <Link to="/shop">
              Shop all <ArrowRight />
            </Link>
          </Button>
        </div>

        {loading ? (
          <ProductGridSkeleton
            count={8}
            className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4"
          />
        ) : products.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              New styles are on the way. Check back soon for fresh arrivals.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {products.slice(0, 8).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {perks.map((perk) => {
          const Icon = perk.icon;

          return (
            <Card key={perk.title}>
              <CardContent className="flex items-start gap-4 pt-6">
                <div className="rounded-lg bg-muted p-2">
                  <Icon className="size-5" />
                </div>
                <div>
                  <p className="font-semibold">{perk.title}</p>
                  <p className="text-sm text-muted-foreground">{perk.text}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <section className="rounded-3xl bg-neutral-950 px-6 py-14 text-center text-white">
        <h2 className="text-2xl font-bold sm:text-3xl">
          Create your JCM Store account
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-neutral-300">
          Save your delivery addresses, check out faster, and keep track of
          every order in one place.
        </p>
        <Button asChild size="lg" variant="secondary" className="mt-6">
          <Link to="/login">Create an account</Link>
        </Button>
      </section>
    </div>
  );
}
