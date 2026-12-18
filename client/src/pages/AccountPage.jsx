import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Ban, MapPin, Package, Pencil, Plus, Trash2, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import StatusBadge from "../components/admin/StatusBadge";
import FeedbackAlertDialog from "../components/FeedbackAlertDialog";
import {
  AccountAddressesSkeleton,
  AccountOrdersSkeleton,
} from "../components/skeletons/StoreSkeletons";
import {
  createAddress,
  deleteAddress,
  getAddresses,
  updateAddress,
} from "../services/accountService";
import { getOrders, cancelOrder } from "../services/commerceService";
import { updateProfile } from "../services/authService";
import { useAuthStore } from "../store/authStore";
import { formatCurrency, formatDate } from "../utils/format";
import { logActionError } from "../utils/logger";
import {
  getPasswordValidationError,
  isStrongPassword,
} from "../utils/passwordPolicy";
import PasswordStrength from "../components/PasswordStrength";

const emptyAddress = {
  label: "",
  recipientName: "",
  phone: "",
  addressLine: "",
  barangay: "",
  city: "",
  province: "",
  postalCode: "",
  isDefault: false,
};

export default function AccountPage() {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const [profile, setProfile] = useState({
    name: user?.name ?? "",
    phone: user?.phone ?? "",
    password: "",
  });
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [addresses, setAddresses] = useState([]);
  const [addressForm, setAddressForm] = useState(emptyAddress);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressDialogOpen, setAddressDialogOpen] = useState(false);
  const [addressBusy, setAddressBusy] = useState(false);
  const [addressMessage, setAddressMessage] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [cancelBusyId, setCancelBusyId] = useState(null);
  const [orderToCancel, setOrderToCancel] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getAddresses(), getOrders({ limit: 50 })])
      .then(([addressResponse, orderResponse]) => {
        if (!cancelled) {
          setAddresses(addressResponse.data.data);
          setOrders(orderResponse.data.data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load account data failed", err);
          setAddressMessage(
            "We couldn't load your account data right now. Please try again later.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setOrdersLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const queueFeedback = (message) => {
    window.setTimeout(() => setFeedback(message), 220);
  };

  const handleConfirmCancelOrder = async () => {
    const order = orderToCancel;
    setOrderToCancel(null);
    if (!order) return;

    setCancelBusyId(order.id);

    try {
      const response = await cancelOrder(order.id);
      setOrders((current) =>
        current.map((item) =>
          item.id === order.id ? response.data.data : item,
        ),
      );
      queueFeedback({
        title: "Order cancelled",
        description: `Order ${order.orderNumber} was cancelled and the items were returned to stock.`,
      });
    } catch (err) {
      logActionError("Cancel order failed", err);
      queueFeedback({
        tone: "error",
        title: "Could not cancel order",
        description:
          "We couldn't cancel this order right now. Please try again.",
      });
    } finally {
      setCancelBusyId(null);
    }
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileError("");

    if (profile.password && !isStrongPassword(profile.password)) {
      setProfileError(getPasswordValidationError(profile.password));
      return;
    }

    setProfileBusy(true);

    try {
      const payload = {
        name: profile.name,
        phone: profile.phone || null,
        ...(profile.password ? { password: profile.password } : {}),
      };
      const response = await updateProfile(payload);
      setUser(response.data.data);
      setProfile((current) => ({ ...current, password: "" }));
      setProfileError("");
      setFeedback({
        title: "Profile updated",
        description: "Your account details have been saved.",
      });
    } catch (err) {
      logActionError("Update profile failed", err);
      setFeedback({
        tone: "error",
        title: "Could not update profile",
        description:
          "We couldn't save your changes right now. Please try again.",
      });
    } finally {
      setProfileBusy(false);
    }
  };

  const refreshAddresses = async () => {
    const response = await getAddresses();
    setAddresses(response.data.data);
  };

  const openNewAddress = () => {
    setEditingAddressId(null);
    setAddressForm(emptyAddress);
    setAddressMessage("");
    setAddressDialogOpen(true);
  };

  const openEditAddress = (address) => {
    setEditingAddressId(address.id);
    setAddressForm({
      label: address.label ?? "",
      recipientName: address.recipientName,
      phone: address.phone,
      addressLine: address.addressLine,
      barangay: address.barangay,
      city: address.city,
      province: address.province,
      postalCode: address.postalCode,
      isDefault: address.isDefault,
    });
    setAddressMessage("");
    setAddressDialogOpen(true);
  };

  const handleAddressSubmit = async (event) => {
    event.preventDefault();
    setAddressMessage("");
    setAddressBusy(true);

    try {
      const payload = {
        ...addressForm,
        label: addressForm.label || undefined,
      };
      const wasEditing = Boolean(editingAddressId);

      if (wasEditing) {
        await updateAddress(editingAddressId, payload);
      } else {
        await createAddress(payload);
      }

      setAddressDialogOpen(false);
      setAddressForm(emptyAddress);
      setEditingAddressId(null);
      await refreshAddresses();
      queueFeedback({
        title: wasEditing ? "Address updated" : "Address added",
        description: wasEditing
          ? "Your delivery address has been updated."
          : "Your new delivery address has been saved.",
      });
    } catch (err) {
      logActionError("Save address failed", err);
      setAddressMessage(
        "We couldn't save this address right now. Please try again.",
      );
    } finally {
      setAddressBusy(false);
    }
  };

  const handleDeleteAddress = async (address) => {
    setBusyId(address.id);

    try {
      await deleteAddress(address.id);
      await refreshAddresses();
      setFeedback({
        title: "Address deleted",
        description: "The delivery address was removed from your account.",
      });
    } catch (err) {
      logActionError("Delete address failed", err);
      setFeedback({
        tone: "error",
        title: "Could not delete address",
        description:
          "We couldn't delete this address right now. Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <nav className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
        <Link to="/shop" className="hover:text-foreground">
          Shop
        </Link>
        <span>/</span>
        <span className="text-foreground">My account</span>
      </nav>

      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">My account</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {user?.name} · {user?.email}
        </p>
      </div>

      <Tabs defaultValue="orders">
        <TabsList>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="addresses">Addresses</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="mt-4">
          {ordersLoading ? (
            <AccountOrdersSkeleton />
          ) : orders.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center py-14 text-center">
                <Package className="size-10 text-muted-foreground" />
                <p className="mt-3 font-medium">No orders yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  When you place an order, it will show up here.
                </p>
                <Button asChild className="mt-4">
                  <Link to="/shop">Start shopping</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <Card key={order.id}>
                  <CardHeader className="border-b">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle className="font-mono text-base">
                          {order.orderNumber}
                        </CardTitle>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatDate(order.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <StatusBadge status={order.status} />
                        <StatusBadge status={order.payment?.status} />
                        <Badge variant="outline">
                          {order.payment?.method}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 pt-4">
                    {order.items?.map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between text-sm text-muted-foreground"
                      >
                        <span>
                          {item.productName} ({item.size}/{item.color}) ×{" "}
                          {item.quantity}
                        </span>
                        <span>{formatCurrency(item.lineTotal)}</span>
                      </div>
                    ))}
                    <Separator />
                    <div className="flex justify-between font-semibold">
                      <span>Total</span>
                      <span>{formatCurrency(order.totalAmount)}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Delivering to {order.recipientName} · {order.addressLine},{" "}
                      {order.city}
                    </p>
                  </CardContent>
                  {order.status === "DELIVERED" && (
                    <CardFooter className="text-xs text-muted-foreground">
                      You can now review items from this order on their product
                      pages.
                    </CardFooter>
                  )}
                  {order.status === "CANCELLED" && (
                    <CardFooter className="text-xs text-muted-foreground">
                      This order was cancelled and the items were returned to
                      stock.
                    </CardFooter>
                  )}
                  {order.status === "PENDING" && (
                    <CardFooter className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>
                        You can still cancel this order until the store accepts
                        it.
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600"
                        disabled={cancelBusyId === order.id}
                        onClick={() => setOrderToCancel(order)}
                      >
                        <Ban />
                        {cancelBusyId === order.id
                          ? "Cancelling..."
                          : "Cancel order"}
                      </Button>
                    </CardFooter>
                  )}
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="addresses" className="mt-4">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Delivery addresses</h2>
              <p className="text-sm text-muted-foreground">
                Manage where your orders are delivered.
              </p>
            </div>
            <Button onClick={openNewAddress}>
              <Plus /> Add address
            </Button>
          </div>

          {addressMessage && (
            <p className="mb-4 rounded-md bg-muted px-3 py-2 text-sm">
              {addressMessage}
            </p>
          )}

          {ordersLoading ? (
            <AccountAddressesSkeleton />
          ) : addresses.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center py-14 text-center">
                <MapPin className="size-10 text-muted-foreground" />
                <p className="mt-3 font-medium">No addresses saved</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Add a delivery address to check out faster.
                </p>
                <Button className="mt-4" onClick={openNewAddress}>
                  <Plus /> Add address
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {addresses.map((address) => (
                <Card key={address.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium">
                            {address.label || address.recipientName}
                          </p>
                          {address.isDefault && (
                            <Badge variant="secondary">Default</Badge>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {address.recipientName} · {address.phone}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {address.addressLine}, {address.barangay},{" "}
                          {address.city}, {address.province}{" "}
                          {address.postalCode}
                        </p>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEditAddress(address)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-red-600"
                          disabled={busyId === address.id}
                          onClick={() => handleDeleteAddress(address)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="profile" className="mt-4">
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <User className="size-5" /> Profile details
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleProfileSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="profile-name">Full name</Label>
                  <Input
                    id="profile-name"
                    className="mt-1"
                    value={profile.name}
                    onChange={(event) =>
                      setProfile({ ...profile, name: event.target.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="profile-phone">Phone number</Label>
                  <Input
                    id="profile-phone"
                    className="mt-1"
                    value={profile.phone}
                    onChange={(event) =>
                      setProfile({ ...profile, phone: event.target.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="profile-password">
                    New password (optional)
                  </Label>
                  <Input
                    id="profile-password"
                    type="password"
                    autoComplete="new-password"
                    className="mt-1"
                    placeholder="Leave blank to keep current password"
                    value={profile.password}
                    onChange={(event) => {
                      const password = event.target.value;
                      setProfile((current) => ({ ...current, password }));
                      setProfileError("");
                    }}
                  />
                  <PasswordStrength password={profile.password} />
                  {profileError && (
                    <p
                      className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600"
                      role="alert"
                    >
                      {profileError}
                    </p>
                  )}
                </div>

                <Button type="submit" disabled={profileBusy}>
                  {profileBusy ? "Saving..." : "Save profile"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={addressDialogOpen} onOpenChange={setAddressDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingAddressId ? "Edit address" : "Add new address"}
            </DialogTitle>
            <DialogDescription>
              This is where your orders will be delivered.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddressSubmit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="address-label">Label (optional)</Label>
                <Input
                  id="address-label"
                  className="mt-1"
                  placeholder="Home, Office..."
                  value={addressForm.label}
                  onChange={(event) =>
                    setAddressForm({ ...addressForm, label: event.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="address-recipient">Recipient name</Label>
                <Input
                  id="address-recipient"
                  className="mt-1"
                  required
                  value={addressForm.recipientName}
                  onChange={(event) =>
                    setAddressForm({
                      ...addressForm,
                      recipientName: event.target.value,
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="address-phone">Phone</Label>
                <Input
                  id="address-phone"
                  className="mt-1"
                  required
                  value={addressForm.phone}
                  onChange={(event) =>
                    setAddressForm({ ...addressForm, phone: event.target.value })
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="address-line">Street address</Label>
                <Input
                  id="address-line"
                  className="mt-1"
                  required
                  value={addressForm.addressLine}
                  onChange={(event) =>
                    setAddressForm({
                      ...addressForm,
                      addressLine: event.target.value,
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="address-barangay">Barangay</Label>
                <Input
                  id="address-barangay"
                  className="mt-1"
                  required
                  value={addressForm.barangay}
                  onChange={(event) =>
                    setAddressForm({
                      ...addressForm,
                      barangay: event.target.value,
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="address-city">City</Label>
                <Input
                  id="address-city"
                  className="mt-1"
                  required
                  value={addressForm.city}
                  onChange={(event) =>
                    setAddressForm({ ...addressForm, city: event.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="address-province">Province</Label>
                <Input
                  id="address-province"
                  className="mt-1"
                  required
                  value={addressForm.province}
                  onChange={(event) =>
                    setAddressForm({
                      ...addressForm,
                      province: event.target.value,
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="address-postal">Postal code</Label>
                <Input
                  id="address-postal"
                  className="mt-1"
                  required
                  value={addressForm.postalCode}
                  onChange={(event) =>
                    setAddressForm({
                      ...addressForm,
                      postalCode: event.target.value,
                    })
                  }
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={addressForm.isDefault}
                onChange={(event) =>
                  setAddressForm({
                    ...addressForm,
                    isDefault: event.target.checked,
                  })
                }
              />
              Set as default address
            </label>

            {addressMessage && (
              <p className="text-sm text-muted-foreground">{addressMessage}</p>
            )}

            <DialogFooter>
              <Button type="submit" disabled={addressBusy}>
                {addressBusy
                  ? "Saving..."
                  : editingAddressId
                    ? "Update address"
                    : "Add address"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddressDialogOpen(false)}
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
        open={Boolean(orderToCancel)}
        onOpenChange={(open) => {
          if (!open) setOrderToCancel(null);
        }}
        tone="danger"
        title="Cancel this order?"
        description={
          orderToCancel
            ? `Cancel order ${orderToCancel.orderNumber}? This cannot be undone and the items will be returned to stock.`
            : ""
        }
        actionLabel="Cancel order"
        onAction={handleConfirmCancelOrder}
        secondaryLabel="Keep order"
      />
    </div>
  );
}
