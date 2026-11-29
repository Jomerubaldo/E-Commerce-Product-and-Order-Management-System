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
import StatusBadge from "@/components/admin/StatusBadge";
import api from "../../services/api";
import { invalidateCategories } from "../../services/catalogService";
import { getErrorMessage } from "../../utils/format";

const emptyForm = { name: "", slug: "", description: "" };

const fetchCategories = async () => {
  const response = await api.get("/categories", {
    params: { includeInactive: true },
  });
  return response.data.data;
};

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const [rowBusyId, setRowBusyId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    fetchCategories()
      .then((data) => {
        if (!cancelled) setCategories(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Failed to load categories."));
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

    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
      };

      if (editingId) {
        await api.patch(`/categories/${editingId}`, payload);
        setMessage("Category updated.");
      } else {
        await api.post("/categories", payload);
        setMessage("Category added.");
      }

      setDialogOpen(false);
      setForm(emptyForm);
      setEditingId(null);
      await refresh();
    } catch (err) {
      setFormError(getErrorMessage(err, "Failed to save category."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (category) => {
    setRowBusyId(category.id);
    setMessage("");

    try {
      await api.patch(`/categories/${category.id}`, {
        isActive: !category.isActive,
      });
      setMessage(
        `"${category.name}" ${category.isActive ? "deactivated" : "activated"}.`,
      );
      await refresh();
    } catch (err) {
      setMessage(getErrorMessage(err, "Failed to update category status."));
    } finally {
      setRowBusyId(null);
    }
  };

  const handleDelete = async (category) => {
    if (!window.confirm(`Delete "${category.name}"? This cannot be undone.`)) {
      return;
    }

    setRowBusyId(category.id);
    setMessage("");

    try {
      await api.delete(`/categories/${category.id}`);
      setMessage(`"${category.name}" deleted.`);
      await refresh();
    } catch (err) {
      setMessage(getErrorMessage(err, "Failed to delete category."));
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

      {message && (
        <p className="mb-4 rounded-md bg-muted px-3 py-2 text-sm">{message}</p>
      )}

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
              {loading && (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    Loading categories...
                  </TableCell>
                </TableRow>
              )}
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
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-red-600"
                        disabled={rowBusyId === category.id}
                        onClick={() => handleDelete(category)}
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
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Saving..."
                  : editingId
                    ? "Save changes"
                    : "Add category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
