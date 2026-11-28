import { useEffect, useState } from "react";
import api from "../../services/api";

const getErrorMessage = (err, fallback) => {
  const data = err.response?.data;
  const fieldErrors = data?.errors
    ?.map((item) => `${item.field}: ${item.message}`)
    .join(", ");

  return fieldErrors || data?.message || fallback;
};

const fetchCategories = async () => {
  const response = await api.get("/categories", {
    params: { includeInactive: true },
  });

  return response.data.data;
};

function Categories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  //form state
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  //row action state
  const [rowBusyId, setRowBusyId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const isEditing = editingId !== null;

  useEffect(() => {
    let cancelled = false;

    fetchCategories()
      .then((data) => {
        if (!cancelled) setCategories(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getErrorMessage(err, "Failed to load categories. Try again."),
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
    const data = await fetchCategories();
    setCategories(data);
    setError("");
  };

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setSlug("");
    setDescription("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    if (!name.trim()) {
      setFormError("Category name is required.");
      return;
    }

    setSubmitting(true);

    try {
      if (isEditing) {
        await api.patch(`/categories/${editingId}`, {
          name: name.trim(),
          slug: slug.trim() || undefined,
          description: description.trim() ? description.trim() : null,
        });
        setFormSuccess("Category updated successfully.");
      } else {
        await api.post("/categories", {
          name: name.trim(),
          ...(slug.trim() ? { slug: slug.trim() } : {}),
          ...(description.trim() ? { description: description.trim() } : {}),
        });
        setFormSuccess("Category added successfully.");
      }

      resetForm();
      await refresh();
    } catch (err) {
      setFormError(
        getErrorMessage(
          err,
          isEditing ? "Failed to update category." : "Failed to add category.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (category) => {
    setEditingId(category.id);
    setName(category.name);
    setSlug(category.slug);
    setDescription(category.description ?? "");
    setFormError("");
    setFormSuccess("");
  };

  const handleCancelEdit = () => {
    resetForm();
    setFormError("");
    setFormSuccess("");
  };

  const handleToggleStatus = async (category) => {
    setRowBusyId(category.id);
    setActionError("");
    setActionSuccess("");

    try {
      await api.patch(`/categories/${category.id}`, {
        isActive: !category.isActive,
      });

      setActionSuccess(
        `"${category.name}" ${category.isActive ? "deactivated" : "activated"}.`,
      );
      await refresh();
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to update category status."));
    } finally {
      setRowBusyId(null);
    }
  };

  const handleDelete = async (category) => {
    const confirmed = window.confirm(
      `Delete "${category.name}"? This cannot be undone.`,
    );

    if (!confirmed) return;

    setRowBusyId(category.id);
    setActionError("");
    setActionSuccess("");

    try {
      await api.delete(`/categories/${category.id}`);

      if (editingId === category.id) {
        resetForm();
      }

      setActionSuccess(`"${category.name}" deleted.`);
      await refresh();
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to delete category."));
    } finally {
      setRowBusyId(null);
    }
  };

  return (
    <div>
      <h2 className="mb-6 text-xl font-semibold">Categories</h2>

      <form
        onSubmit={handleSubmit}
        className="max-w-md space-y-5 rounded-lg border border-gray-200 bg-white p-6 shadow-sm"
      >
        <h3 className="text-lg font-semibold text-gray-800">
          {isEditing ? "Edit category" : "Add category"}
        </h3>

        <div>
          <label
            htmlFor="name"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Name
          </label>
          <input
            id="name"
            type="text"
            placeholder="Tshirt"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/30"
          />
        </div>

        <div>
          <label
            htmlFor="slug"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Slug <span className="text-gray-400">(optional)</span>
          </label>
          <input
            id="slug"
            type="text"
            placeholder="tshirt"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/30"
          />
          <p className="mt-1 text-xs text-gray-400">
            Leave blank to auto-generate from the name.
          </p>
        </div>

        <div>
          <label
            htmlFor="description"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Description
          </label>
          <textarea
            id="description"
            rows={3}
            placeholder="Tshirt-Black with anime"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/30"
          />
        </div>

        {formError && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
            {formError}
          </p>
        )}

        {formSuccess && (
          <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-600">
            {formSuccess}
          </p>
        )}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 rounded-md bg-green-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500/50 active:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? "Saving..."
              : isEditing
                ? "Save changes"
                : "Add category"}
          </button>

          {isEditing && (
            <button
              type="button"
              onClick={handleCancelEdit}
              disabled={submitting}
              className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="mt-8">
        {actionError && (
          <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
            {actionError}
          </p>
        )}

        {actionSuccess && (
          <p className="mb-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-600">
            {actionSuccess}
          </p>
        )}

        {loading && (
          <p className="text-sm text-gray-500">Loading categories...</p>
        )}

        {!loading && error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        )}

        {!loading && !error && (
          <div className="overflow-x-auto rounded-lg border border-gray-200 shadow-sm">
            <table className="min-w-full table-auto divide-y divide-gray-200 text-left text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 font-semibold uppercase tracking-wider text-gray-600">
                    Name
                  </th>
                  <th className="px-6 py-3 font-semibold uppercase tracking-wider text-gray-600">
                    Slug
                  </th>
                  <th className="px-6 py-3 font-semibold uppercase tracking-wider text-gray-600">
                    Description
                  </th>
                  <th className="px-6 py-3 font-semibold uppercase tracking-wider text-gray-600">
                    Products
                  </th>
                  <th className="px-6 py-3 font-semibold uppercase tracking-wider text-gray-600">
                    Status
                  </th>
                  <th className="px-6 py-3 font-semibold uppercase tracking-wider text-gray-600">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {categories.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-6 text-center text-gray-500"
                    >
                      No categories yet. Add one using the form above.
                    </td>
                  </tr>
                ) : (
                  categories.map((category) => {
                    const isBusy = rowBusyId === category.id;

                    return (
                      <tr
                        key={category.id}
                        className="transition-colors hover:bg-gray-50"
                      >
                        <td className="whitespace-nowrap px-6 py-4 font-medium text-gray-900">
                          {category.name}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-gray-600">
                          {category.slug}
                        </td>
                        <td className="px-6 py-4 text-gray-600">
                          {category.description || "—"}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-gray-600">
                          {category._count?.products ?? 0}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <span
                            className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
                              category.isActive
                                ? "bg-green-100 text-green-700"
                                : "bg-gray-200 text-gray-600"
                            }`}
                          >
                            {category.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleEdit(category)}
                              disabled={isBusy}
                              className="rounded border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleStatus(category)}
                              disabled={isBusy}
                              className="rounded border border-amber-300 px-2 py-1 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {category.isActive ? "Deactivate" : "Activate"}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDelete(category)}
                              disabled={isBusy}
                              className="rounded border border-red-300 px-2 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default Categories;
