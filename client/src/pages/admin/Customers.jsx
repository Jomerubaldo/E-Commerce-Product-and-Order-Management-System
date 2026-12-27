import { useEffect, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import PasswordStrength from "@/components/PasswordStrength";
import { TableRowsSkeleton } from "@/components/skeletons/AdminSkeletons";
import useDebouncedValue from "@/hooks/useDebouncedValue";
import {
  createUser,
  deleteUser,
  getUsers,
  updateUser,
} from "../../services/accountService";
import { formatDate } from "../../utils/format";
import { logActionError } from "../../utils/logger";
import {
  getPasswordValidationError,
  isStrongPassword,
} from "../../utils/passwordPolicy";

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  password: "",
  role: "CUSTOMER",
  isActive: true,
};

const initialsOf = (name) =>
  String(name ?? "")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const PAGE_SIZE = 20;

export default function Customers() {
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebouncedValue(search);
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [userToDelete, setUserToDelete] = useState(null);

  const requestKey = `${page}|${roleFilter}|${debouncedSearch}`;
  const loading = loadedKey !== requestKey;

  const listParams = {
    page,
    limit: PAGE_SIZE,
    role: roleFilter === "ALL" ? undefined : roleFilter,
    search: debouncedSearch || undefined,
  };

  const loadUsers = async () => {
    const response = await getUsers(listParams);
    setUsers(response.data.data);
    setPagination(response.data.pagination ?? null);
    setError("");
  };

  const queueFeedback = (message) => {
    window.setTimeout(() => setFeedback(message), 220);
  };

  const reloadUsers = async () => {
    try {
      await loadUsers();
    } catch (err) {
      logActionError("Reload users failed", err);
      setError("We couldn't refresh users right now. Please try again later.");
    }
  };

  useEffect(() => {
    let cancelled = false;

    getUsers({
      page,
      limit: PAGE_SIZE,
      role: roleFilter === "ALL" ? undefined : roleFilter,
      search: debouncedSearch || undefined,
    })
      .then((response) => {
        if (!cancelled) {
          setUsers(response.data.data);
          setPagination(response.data.pagination ?? null);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load users failed", err);
          setError(
            "We couldn't load users right now. Please try again later.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [page, roleFilter, debouncedSearch, requestKey]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormError("");
    setDialogOpen(true);
  };

  const openEdit = (user) => {
    setEditingId(user.id);
    setForm({
      name: user.name,
      email: user.email,
      phone: user.phone ?? "",
      password: "",
      role: user.role,
      isActive: user.isActive,
    });
    setFormError("");
    setDialogOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (!form.name.trim() || !form.email.trim()) {
      setFormError("Name and email are required.");
      return;
    }

    if (!editingId && !form.password) {
      setFormError("Password is required when creating a user.");
      return;
    }

    if (form.password && !isStrongPassword(form.password)) {
      setFormError(getPasswordValidationError(form.password));
      return;
    }

    setBusy(true);

    const wasEditing = Boolean(editingId);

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
      } else {
        await createUser(payload);
      }

      setDialogOpen(false);
      setForm(emptyForm);
      setEditingId(null);
      queueFeedback({
        title: wasEditing ? "User updated" : "User created",
        description: wasEditing
          ? "The user details have been saved."
          : "The new user account was created.",
      });
      await reloadUsers();
    } catch (err) {
      logActionError("Save user failed", err);
      setFormError("We couldn't save this user right now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = (user) => {
    setUserToDelete(user);
  };

  const handleConfirmDelete = async () => {
    const user = userToDelete;
    setUserToDelete(null);
    if (!user) return;

    try {
      await deleteUser(user.id);
      await reloadUsers();
      queueFeedback({
        title: "User deleted",
        description: `"${user.name}" was removed.`,
      });
    } catch (err) {
      logActionError("Delete user failed", err);
      queueFeedback({
        tone: "error",
        title: "Could not delete user",
        description:
          "We couldn't delete this user right now. Please try again.",
      });
    }
  };

  return (
    <div>
      <PageHeader
        title="Customers & users"
        description="Manage customer accounts and staff access."
      >
        <Button onClick={openCreate}>
          <Plus /> Add user
        </Button>
      </PageHeader>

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
            placeholder="Search name, email, phone"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </div>

        <Select
          value={roleFilter}
          onValueChange={(value) => {
            setRoleFilter(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All roles</SelectItem>
            <SelectItem value="CUSTOMER">Customers</SelectItem>
            <SelectItem value="STAFF">Staff</SelectItem>
            <SelectItem value="ADMIN">Admins</SelectItem>
          </SelectContent>
        </Select>

        <p className="text-sm text-muted-foreground sm:ml-auto">
          {pagination?.total ?? users.length} user
          {(pagination?.total ?? users.length) === 1 ? "" : "s"}
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && <TableRowsSkeleton columns={6} rows={6} />}
              {!loading && users.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground">
                    No users match your filters.
                  </TableCell>
                </TableRow>
              )}
              {!loading &&
                users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-9">
                          <AvatarFallback>{initialsOf(user.name)}</AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{user.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {user.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {user.phone || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{user.role}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          user.isActive
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-stone-200 bg-stone-100 text-stone-600"
                        }
                      >
                        {user.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(user.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEdit(user)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-red-600"
                          onClick={() => handleDelete(user)}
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
        itemLabel="users"
        className="mt-4"
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit user" : "Add user"}</DialogTitle>
            <DialogDescription>
              {editingId
                ? "Update account details, role, status, or reset the password."
                : "Create a customer, staff, or admin account."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="user-name">Name</Label>
                <Input
                  id="user-name"
                  className="mt-1"
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="user-email">Email</Label>
                <Input
                  id="user-email"
                  type="email"
                  className="mt-1"
                  value={form.email}
                  onChange={(event) =>
                    setForm({ ...form, email: event.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="user-phone">Phone</Label>
                <Input
                  id="user-phone"
                  className="mt-1"
                  value={form.phone}
                  onChange={(event) =>
                    setForm({ ...form, phone: event.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="user-password">
                  {editingId ? "New password (optional)" : "Password"}
                </Label>
                <Input
                  id="user-password"
                  type="password"
                  autoComplete="new-password"
                  className="mt-1"
                  value={form.password}
                  onChange={(event) =>
                    setForm({ ...form, password: event.target.value })
                  }
                />
              </div>
              {form.password && (
                <div className="sm:col-span-2">
                  <PasswordStrength password={form.password} />
                </div>
              )}
              <div>
                <Label>Role</Label>
                <Select
                  value={form.role}
                  onValueChange={(value) => setForm({ ...form, role: value })}
                >
                  <SelectTrigger className="mt-1 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CUSTOMER">Customer</SelectItem>
                    <SelectItem value="STAFF">Staff</SelectItem>
                    <SelectItem value="ADMIN">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Account status</Label>
                <Select
                  value={form.isActive ? "ACTIVE" : "INACTIVE"}
                  onValueChange={(value) =>
                    setForm({ ...form, isActive: value === "ACTIVE" })
                  }
                >
                  <SelectTrigger className="mt-1 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="INACTIVE">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-muted-foreground sm:col-span-2">
                Staff can access the staff panel. Only administrators can create
                staff accounts or change their passwords.
              </p>
            </div>

            {formError && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
                {formError}
              </p>
            )}

            <DialogFooter>
              <Button type="submit" disabled={busy}>
                {busy
                  ? "Saving..."
                  : editingId
                    ? "Save changes"
                    : "Add user"}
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
        open={Boolean(userToDelete)}
        onOpenChange={(open) => {
          if (!open) setUserToDelete(null);
        }}
        tone="danger"
        title="Delete this user?"
        description={
          userToDelete
            ? `Delete "${userToDelete.name}"? This cannot be undone.`
            : ""
        }
        actionLabel="Delete user"
        onAction={handleConfirmDelete}
        secondaryLabel="Keep user"
      />
    </div>
  );
}
