import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PageHeader from "@/components/admin/PageHeader";
import FeedbackAlertDialog from "@/components/FeedbackAlertDialog";
import { TableRowsSkeleton } from "@/components/skeletons/AdminSkeletons";
import StatusBadge from "@/components/admin/StatusBadge";
import api from "../../services/api";
import { invalidateCategories } from "../../services/catalogService";
import { logActionError } from "../../utils/logger";
import { useAuthStore } from "@/store/authStore";

const emptyForm = { name: "", slug: "", description: "" };

const fetchCategories = async () => {
  const response = await api.get("/categories", {
    params: { includeInactive: true },
  });
  return response.data.data;
};

export default function Categories() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "ADMIN";

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const [rowBusyId, setRowBusyId] = useState(null);
  const [categoryToDelete, setCategoryToDelete] = useState(null);

  useEffect(() => {
    let cancelled = false;

    fetchCategories()
      .then((data) => {
        if (!cancelled) setCategories(data);
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load categories failed", err);
          setError(
            "We couldn't load categories right now. Please try again later.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = async () => {
    invalidateCategories();
    const data = await fetchCategories();
    setCategories(data);
    setError("");
  };

  const queueFeedback = (message) => {
    window.setTimeout(() => setFeedback(message), 220);
  };

  const refreshAfterAction = async () => {
    try {
      await refresh();
    } catch (err) {
      logActionError("Reload categories failed", err);
      setError(
        "We couldn't refresh categories right now. Please try again later.",
      );
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormError("");
    setDialogOpen(true);
  };

  const openEdit = (category) => {
    setEditingId(category.id);
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description ?? "",
    });
    setFormError("");
    setDialogOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (!form.name.trim()) {
      setFormError("Category name is required.");
      return;
    }

    setSubmitting(true);

    const wasEditing = Boolean(editingId);
    const categoryName = form.name.trim();

    try {
      const payload = {
        name: categoryName,
        description: form.description.trim() || null,
        ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
      };

      if (editingId) {
        await api.patch(`/categories/${editingId}`, payload);
      } else {
        await api.post("/categories", payload);
      }

      setDialogOpen(false);
      setForm(emptyForm);
      setEditingId(null);
      queueFeedback({
        title: wasEditing ? "Category updated" : "Category added",
        description: wasEditing
          ? `"${categoryName}" has been updated.`
          : `"${categoryName}" has been added.`,
      });
      await refreshAfterAction();
    } catch (err) {
      logActionError("Save category failed", err);
      setFormError(
        "We couldn't save this category right now. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (category) => {
    setRowBusyId(category.id);
    const nextActive = !category.isActive;

    try {
      await api.patch(`/categories/${category.id}`, {
        isActive: nextActive,
      });
      setFeedback({
        title: nextActive ? "Category activated" : "Category deactivated",
        description: `"${category.name}" is now ${
          nextActive ? "active" : "inactive"
        }.`,
      });
      await refreshAfterAction();
    } catch (err) {
      logActionError("Update category status failed", err);
      setFeedback({
        tone: "error",
        title: "Could not update category status",
        description:
          "We couldn't update this category's status right now. Please try again.",
      });
    } finally {
      setRowBusyId(null);
    }
  };

  const handleDelete = (category) => {
    setCategoryToDelete(category);
  };

  const handleConfirmDelete = async () => {
    const category = categoryToDelete;
    setCategoryToDelete(null);
    if (!category) return;

    setRowBusyId(category.id);

    try {
      await api.delete(`/categories/${category.id}`);
      await refreshAfterAction();
      queueFeedback({
        title: "Category deleted",
        description: `"${category.name}" was removed.`,
      });
    } catch (err) {
      logActionError("Delete category failed", err);
      queueFeedback({
        tone: "error",
        title: "Could not delete category",
        description:
          "We couldn't delete this category right now. Please try again.",
      });
    } finally {
      setRowBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Categories"
        description="Organize your products into shoppable categories."
      >
        <Button onClick={openCreate}>
          <Plus /> Add category
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Products</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && <TableRowsSkeleton columns={5} rows={5} />}
              {!loading && error && (
                <TableRow>
                  <TableCell colSpan={5} className="text-red-600">
                    {error}
                  </TableCell>
                </TableRow>
              )}
              {!loading && !error && categories.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    No categories yet. Add one to get started.
                  </TableCell>
                </TableRow>
              )}
              {categories.map((category) => (
                <TableRow key={category.id}>
                  <TableCell>
                    <p className="font-medium">{category.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {category.slug}
                    </p>
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-muted-foreground">
                    {category.description || "—"}
                  </TableCell>
                  <TableCell>{category._count?.products ?? 0}</TableCell>
                  <TableCell>
                    <StatusBadge
                      status={category.isActive ? "ACTIVE" : "INACTIVE"}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEdit(category)}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={rowBusyId === category.id}
                        onClick={() => handleToggleStatus(category)}
                      >
                        {category.isActive ? "Deactivate" : "Activate"}
                      </Button>
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-red-600"
                          disabled={rowBusyId === category.id}
                          onClick={() => handleDelete(category)}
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit category" : "Add category"}
            </DialogTitle>
            <DialogDescription>
              Categories group products on the storefront.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="category-name">Name</Label>
              <Input
                id="category-name"
                className="mt-1"
                placeholder="T-Shirts"
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
              />
            </div>
            <div>
              <Label htmlFor="category-slug">
                Slug <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="category-slug"
                className="mt-1"
                placeholder="tshirts"
                value={form.slug}
                onChange={(event) =>
                  setForm({ ...form, slug: event.target.value })
                }
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Leave blank to auto-generate from the name.
              </p>
            </div>
            <div>
              <Label htmlFor="category-description">Description</Label>
              <Textarea
                id="category-description"
                className="mt-1"
                rows={3}
                placeholder="Everyday tees and essentials."
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
              />
            </div>

            {formError && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
                {formError}
              </p>
            )}

            <DialogFooter>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Saving..."
                  : editingId
                    ? "Save changes"
                    : "Add category"}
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
        open={Boolean(categoryToDelete)}
        onOpenChange={(open) => {
          if (!open) setCategoryToDelete(null);
        }}
        tone="danger"
        title="Delete this category?"
        description={
          categoryToDelete
            ? `Delete "${categoryToDelete.name}"? This cannot be undone.`
            : ""
        }
        actionLabel="Delete category"
        onAction={handleConfirmDelete}
        secondaryLabel="Keep category"
      />
    </div>
  );
}
