import { Link } from "react-router-dom";
import { ImageOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatCurrency } from "@/utils/format";
import { optimizeImage } from "@/utils/cloudinary";

export default function ProductCard({ product }) {
  const image =
    product.images?.find((item) => item.isPrimary) ?? product.images?.[0];
  const variants = product.variants ?? [];
  const inStock = variants.some((variant) => variant.stock > 0);

  return (
    <Card className="group gap-0 overflow-hidden p-0 transition-shadow hover:shadow-md">
      <Link
        to={`/shop/${product.slug}`}
        className="relative block aspect-[4/5] overflow-hidden bg-muted"
      >
        {image ? (
          <img
            src={optimizeImage(image.imageUrl, { width: 600 })}
            alt={image.altText || product.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <ImageOff className="size-8" />
          </div>
        )}

        {!inStock && (
          <Badge
            variant="secondary"
            className="absolute left-3 top-3 bg-background/90"
          >
            Out of stock
          </Badge>
        )}

        {product.category?.name && (
          <Badge
            variant="outline"
            className="absolute right-3 top-3 bg-background/80 backdrop-blur"
          >
            {product.category.name}
          </Badge>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-1 p-4">
        <Link
          to={`/shop/${product.slug}`}
          className="line-clamp-1 font-medium hover:underline"
        >
          {product.name}
        </Link>
        <p className="text-xs text-muted-foreground">
          {product._count?.reviews
            ? `${product._count.reviews} review${product._count.reviews === 1 ? "" : "s"}`
            : "No reviews yet"}
        </p>
        <p className="mt-1 text-base font-semibold">
          {formatCurrency(product.price)}
        </p>
      </div>
    </Card>
  );
}
