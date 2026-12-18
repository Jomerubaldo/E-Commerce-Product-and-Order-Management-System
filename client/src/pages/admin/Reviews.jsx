import { useEffect, useState } from "react";
import { MessageSquare, Search, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PageHeader from "@/components/admin/PageHeader";
import PaginationBar from "@/components/PaginationBar";
import FeedbackAlertDialog from "@/components/FeedbackAlertDialog";
import { TableRowsSkeleton } from "@/components/skeletons/AdminSkeletons";
import useDebouncedValue from "@/hooks/useDebouncedValue";
import { deleteReview, getReviews } from "@/services/reviewService";
import { formatDate } from "@/utils/format";
import { logActionError } from "@/utils/logger";

const PAGE_SIZE = 20;

function RatingStars({ rating }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          className={
            value <= rating
              ? "size-3.5 fill-amber-400 text-amber-400"
              : "size-3.5 text-muted-foreground"
          }
        />
      ))}
    </div>
  );
}

export default function Reviews() {
  const [reviews, setReviews] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [reviewToDelete, setReviewToDelete] = useState(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebouncedValue(search);
  const [page, setPage] = useState(1);

  const requestKey = `${page}|${debouncedSearch}`;
  const loading = loadedKey !== requestKey;

  const loadReviews = async () => {
    const response = await getReviews({
      page,
      limit: PAGE_SIZE,
      search: debouncedSearch || undefined,
    });

    setReviews(response.data.data);
    setPagination(response.data.pagination ?? null);
    setError("");
  };

  useEffect(() => {
    let cancelled = false;

    getReviews({
      page,
      limit: PAGE_SIZE,
      search: debouncedSearch || undefined,
    })
      .then((response) => {
        if (!cancelled) {
          setReviews(response.data.data);
          setPagination(response.data.pagination ?? null);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load reviews failed", err);
          setError(
            "We couldn't load reviews right now. Please try again later.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [page, debouncedSearch, requestKey]);

  const queueFeedback = (message) => {
    window.setTimeout(() => setFeedback(message), 220);
  };

  const handleDelete = (review) => {
    setReviewToDelete(review);
  };

  const handleConfirmDelete = async () => {
    const review = reviewToDelete;
    setReviewToDelete(null);
    if (!review) return;

    setBusyId(review.id);

    try {
      await deleteReview(review.id);
      await loadReviews();
      queueFeedback({
        title: "Review deleted",
        description: "The review has been removed.",
      });
    } catch (err) {
      logActionError("Delete review failed", err);
      queueFeedback({
        tone: "error",
        title: "Could not delete review",
        description:
          "We couldn't delete this review right now. Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Reviews"
        description="Moderate customer reviews across the catalog."
      />

      {error && (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search customer, product, or comment"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </div>

        <p className="text-sm text-muted-foreground sm:ml-auto">
          {pagination?.total ?? reviews.length} review
          {(pagination?.total ?? reviews.length) === 1 ? "" : "s"}
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead>Comment</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && <TableRowsSkeleton columns={6} rows={6} />}
              {!loading && reviews.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground">
                    <span className="flex items-center gap-2">
                      <MessageSquare className="size-4" /> No reviews found.
                    </span>
                  </TableCell>
                </TableRow>
              )}
              {!loading &&
                reviews.map((review) => (
                  <TableRow key={review.id}>
                    <TableCell>
                      <p className="font-medium">{review.product?.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {review.product?.slug}
                      </p>
                    </TableCell>
                    <TableCell>{review.user?.name}</TableCell>
                    <TableCell>
                      <RatingStars rating={review.rating} />
                    </TableCell>
                    <TableCell className="max-w-xs">
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {review.comment || "—"}
                      </p>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(review.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-red-600"
                          disabled={busyId === review.id}
                          onClick={() => handleDelete(review)}
                          aria-label="Delete review"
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
        itemLabel="reviews"
        className="mt-4"
      />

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
        open={Boolean(reviewToDelete)}
        onOpenChange={(open) => {
          if (!open) setReviewToDelete(null);
        }}
        tone="danger"
        title="Delete this review?"
        description={
          reviewToDelete
            ? `Delete the review by ${reviewToDelete.user?.name ?? "this customer"}? This cannot be undone.`
            : ""
        }
        actionLabel="Delete review"
        onAction={handleConfirmDelete}
        secondaryLabel="Keep review"
      />
    </div>
  );
}
