import { useEffect, useState } from "react";
import {
  createUser,
  deleteUser,
  getUsers,
  updateUser,
} from "../../services/accountService";
import { formatDate, getErrorMessage } from "../../utils/format";

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  password: "",
  role: "CUSTOMER",
  isActive: true,
};

function Customers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const loadUsers = async () => {
    const response = await getUsers();
    setUsers(response.data.data);
    setError("");
  };

  useEffect(() => {
    let cancelled = false;

    getUsers()
      .then((response) => {
        if (!cancelled) setUsers(response.data.data);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load users."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");

    if (!form.name.trim() || !form.email.trim()) {
      setMessage("Name and email are required.");
      return;
    }

    setBusy(true);

    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        role: form.role,
        isActive: form.isActive,
        ...(form.password ? { password: form.password } : {}),
      };

      if (editingId) {
        await updateUser(editingId, payload);
        setMessage("User updated.");
      } else {
        if (!form.password) {
          setMessage("Password is required when creating a user.");
          return;
        }
        await createUser(payload);
        setMessage("User created. A cart was created automatically.");
      }

      resetForm();
      await loadUsers();
    } catch (err) {
      setMessage(getErrorMessage(err, "Failed to save user."));
    } finally {
      setBusy(false);
    }
  };

  const handleEdit = (user) => {
    setEditingId(user.id);
    setForm({
      name: user.name,
      email: user.email,
      phone: user.phone ?? "",
      password: "",
      role: user.role,
      isActive: user.isActive,
    });
    setMessage("");
  };

  const handleDelete = async (user) => {
    if (!window.confirm(`Delete "${user.name}"? This cannot be undone.`)) return;

    setBusy(true);
    setMessage("");

    try {
      await deleteUser(user.id);
      await loadUsers();
      setMessage("User deleted.");
    } catch (err) {
      setMessage(getErrorMessage(err, "Failed to delete user."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h2 className="mb-6 text-xl font-semibold">Customers & Users</h2>

      <form
        onSubmit={handleSubmit}
        className="max-w-lg rounded-lg border border-stone-200 bg-white p-6 shadow-sm"
      >
        <h3 className="font-semibold">
          {editingId ? "Edit user" : "Add user"}
        </h3>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <input
            className="rounded-md border border-stone-300 px-3 py-2 text-sm"
            placeholder="Name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <input
            className="rounded-md border border-stone-300 px-3 py-2 text-sm"
            placeholder="Email"
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
          <input
            className="rounded-md border border-stone-300 px-3 py-2 text-sm"
            placeholder="Phone"
            value={form.phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
          />
          <input
            className="rounded-md border border-stone-300 px-3 py-2 text-sm"
            placeholder={editingId ? "New password (optional)" : "Password"}
            type="password"
            value={form.password}
            onChange={(event) =>
              setForm({ ...form, password: event.target.value })
            }
          />
          <select
            className="rounded-md border border-stone-300 px-3 py-2 text-sm"
            value={form.role}
            onChange={(event) => setForm({ ...form, role: event.target.value })}
          >
            <option value="CUSTOMER">Customer</option>
            <option value="ADMIN">Admin</option>
          </select>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) =>
                setForm({ ...form, isActive: event.target.checked })
              }
            />
            Active account
          </label>
        </div>

        {message && <p className="mt-3 text-sm text-stone-600">{message}</p>}

        <div className="mt-4 flex gap-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-neutral-950 px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            {busy ? "Saving..." : editingId ? "Update user" : "Add user"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-md border border-stone-300 px-4 py-2 text-sm"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="mt-8 overflow-x-auto rounded-lg border border-stone-200">
        <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
          <thead className="bg-stone-50">
            <tr>
              {["Name", "Email", "Phone", "Role", "Status", "Joined", "Actions"].map(
                (label) => (
                  <th
                    key={label}
                    className="px-4 py-3 font-semibold uppercase tracking-wider text-stone-600"
                  >
                    {label}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 bg-white">
            {loading && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-stone-500">
                  Loading users...
                </td>
              </tr>
            )}
            {!loading && error && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-red-600">
                  {error}
                </td>
              </tr>
            )}
            {!loading && !error && users.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-stone-500">
                  No users yet.
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              users.map((user) => (
                <tr key={user.id}>
                  <td className="px-4 py-3 font-medium">{user.name}</td>
                  <td className="px-4 py-3">{user.email}</td>
                  <td className="px-4 py-3">{user.phone || "—"}</td>
                  <td className="px-4 py-3">{user.role}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${
                        user.isActive
                          ? "bg-green-100 text-green-700"
                          : "bg-stone-200 text-stone-600"
                      }`}
                    >
                      {user.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-stone-500">
                    {formatDate(user.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => handleEdit(user)}
                        className="rounded border border-stone-300 px-2 py-1"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(user)}
                        disabled={busy}
                        className="rounded border border-red-300 px-2 py-1 text-red-600"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Customers;
