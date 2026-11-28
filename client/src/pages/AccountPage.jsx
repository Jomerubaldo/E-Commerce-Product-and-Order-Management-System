import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  createAddress,
  deleteAddress,
  getAddresses,
  updateAddress,
} from "../services/accountService";
import { getOrders } from "../services/commerceService";
import { updateProfile } from "../services/authService";
import { useAuthStore } from "../store/authStore";
import { formatCurrency, formatDate, getErrorMessage } from "../utils/format";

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

function AccountPage() {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const [profile, setProfile] = useState({
    name: user?.name ?? "",
    phone: user?.phone ?? "",
    password: "",
  });
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");

  const [addresses, setAddresses] = useState([]);
  const [addressForm, setAddressForm] = useState(emptyAddress);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressBusy, setAddressBusy] = useState(false);
  const [addressMessage, setAddressMessage] = useState("");

  const [orders, setOrders] = useState([]);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getAddresses(), getOrders()])
      .then(([addressResponse, orderResponse]) => {
        if (!cancelled) {
          setAddresses(addressResponse.data.data);
          setOrders(orderResponse.data.data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAddressMessage("Failed to load account data.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileMessage("");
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
      setProfileMessage("Profile updated.");
    } catch (err) {
      setProfileMessage(getErrorMessage(err, "Failed to update profile."));
    } finally {
      setProfileBusy(false);
    }
  };

  const refreshAddresses = async () => {
    const response = await getAddresses();
    setAddresses(response.data.data);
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

      if (editingAddressId) {
        await updateAddress(editingAddressId, payload);
        setAddressMessage("Address updated.");
      } else {
        await createAddress(payload);
        setAddressMessage("Address added.");
      }

      setAddressForm(emptyAddress);
      setEditingAddressId(null);
      await refreshAddresses();
    } catch (err) {
      setAddressMessage(getErrorMessage(err, "Failed to save address."));
    } finally {
      setAddressBusy(false);
    }
  };

  const handleEditAddress = (address) => {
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
  };

  const handleDeleteAddress = async (address) => {
    setBusyId(address.id);
    setAddressMessage("");

    try {
      await deleteAddress(address.id);
      await refreshAddresses();
      setAddressMessage("Address deleted.");
    } catch (err) {
      setAddressMessage(getErrorMessage(err, "Failed to delete address."));
    } finally {
      setBusyId(null);
    }
  };

  const inputClass =
    "w-full rounded-md border border-stone-300 px-3 py-2 text-sm focus:border-stone-800 focus:outline-none";

  return (
    <section>
      <h1 className="text-3xl font-bold">My Account</h1>
      <p className="mt-2 text-stone-500">
        {user?.name} — {user?.email}
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <form
          onSubmit={handleProfileSubmit}
          className="h-fit rounded-xl border border-stone-200 bg-white p-6"
        >
          <h2 className="text-lg font-semibold">Profile</h2>
          <div className="mt-4 space-y-3">
            <input
              className={inputClass}
              value={profile.name}
              onChange={(event) =>
                setProfile({ ...profile, name: event.target.value })
              }
              placeholder="Full name"
            />
            <input
              className={inputClass}
              value={profile.phone}
              onChange={(event) =>
                setProfile({ ...profile, phone: event.target.value })
              }
              placeholder="Phone number"
            />
            <input
              type="password"
              className={inputClass}
              value={profile.password}
              onChange={(event) =>
                setProfile({ ...profile, password: event.target.value })
              }
              placeholder="New password (optional)"
            />
          </div>
          {profileMessage && (
            <p className="mt-3 text-sm text-stone-600">{profileMessage}</p>
          )}
          <button
            type="submit"
            disabled={profileBusy}
            className="mt-4 rounded-md bg-neutral-950 px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            {profileBusy ? "Saving..." : "Save profile"}
          </button>
        </form>

        <div className="rounded-xl border border-stone-200 bg-white p-6">
          <h2 className="text-lg font-semibold">Delivery addresses</h2>

          <div className="mt-4 space-y-3">
            {addresses.length === 0 && (
              <p className="text-sm text-stone-500">No addresses saved yet.</p>
            )}
            {addresses.map((address) => (
              <div
                key={address.id}
                className="rounded-lg border border-stone-200 p-4"
              >
                <div className="flex items-center justify-between">
                  <p className="font-medium">
                    {address.label || address.recipientName}
                    {address.isDefault && (
                      <span className="ml-2 rounded bg-stone-200 px-2 py-0.5 text-xs">
                        Default
                      </span>
                    )}
                  </p>
                  <div className="flex gap-2 text-sm">
                    <button
                      type="button"
                      onClick={() => handleEditAddress(address)}
                      className="text-stone-600 underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(address)}
                      disabled={busyId === address.id}
                      className="text-red-600 underline disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <p className="mt-1 text-sm text-stone-500">
                  {address.addressLine}, {address.barangay}, {address.city},{" "}
                  {address.province} {address.postalCode}
                </p>
                <p className="text-sm text-stone-500">{address.phone}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <form
        onSubmit={handleAddressSubmit}
        className="mt-6 rounded-xl border border-stone-200 bg-white p-6"
      >
        <h2 className="font-semibold">
          {editingAddressId ? "Edit address" : "Add new address"}
        </h2>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <input
            className={inputClass}
            placeholder="Label (optional)"
            value={addressForm.label}
            onChange={(event) =>
              setAddressForm({ ...addressForm, label: event.target.value })
            }
          />
          <input
            className={inputClass}
            placeholder="Recipient name"
            required
            value={addressForm.recipientName}
            onChange={(event) =>
              setAddressForm({
                ...addressForm,
                recipientName: event.target.value,
              })
            }
          />
          <input
            className={inputClass}
            placeholder="Phone"
            required
            value={addressForm.phone}
            onChange={(event) =>
              setAddressForm({ ...addressForm, phone: event.target.value })
            }
          />
          <input
            className={inputClass}
            placeholder="Street address"
            required
            value={addressForm.addressLine}
            onChange={(event) =>
              setAddressForm({
                ...addressForm,
                addressLine: event.target.value,
              })
            }
          />
          <input
            className={inputClass}
            placeholder="Barangay"
            required
            value={addressForm.barangay}
            onChange={(event) =>
              setAddressForm({ ...addressForm, barangay: event.target.value })
            }
          />
          <input
            className={inputClass}
            placeholder="City"
            required
            value={addressForm.city}
            onChange={(event) =>
              setAddressForm({ ...addressForm, city: event.target.value })
            }
          />
          <input
            className={inputClass}
            placeholder="Province"
            required
            value={addressForm.province}
            onChange={(event) =>
              setAddressForm({ ...addressForm, province: event.target.value })
            }
          />
          <input
            className={inputClass}
            placeholder="Postal code"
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

        <label className="mt-3 flex items-center gap-2 text-sm">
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
          <p className="mt-3 text-sm text-stone-600">{addressMessage}</p>
        )}

        <div className="mt-4 flex gap-3">
          <button
            type="submit"
            disabled={addressBusy}
            className="rounded-md bg-neutral-950 px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            {addressBusy ? "Saving..." : editingAddressId ? "Update address" : "Add address"}
          </button>
          {editingAddressId && (
            <button
              type="button"
              onClick={() => {
                setEditingAddressId(null);
                setAddressForm(emptyAddress);
              }}
              className="rounded-md border border-stone-300 px-4 py-2 text-sm"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="mt-8">
        <h2 className="text-xl font-semibold">Order history</h2>

        {orders.length === 0 ? (
          <p className="mt-3 text-stone-500">No orders yet.</p>
        ) : (
          <div className="mt-4 space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl border border-stone-200 bg-white p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono font-semibold">
                      {order.orderNumber}
                    </p>
                    <p className="text-xs text-stone-500">
                      {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium">
                      {order.status}
                    </span>
                    <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium">
                      Payment: {order.payment?.status}
                    </span>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {order.items?.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between text-sm text-stone-600"
                    >
                      <span>
                        {item.productName} ({item.size}/{item.color}) ×{" "}
                        {item.quantity}
                      </span>
                      <span>{formatCurrency(item.lineTotal)}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex justify-between border-t border-stone-200 pt-3 font-semibold">
                  <span>Total</span>
                  <span>{formatCurrency(order.totalAmount)}</span>
                </div>

                {order.status === "DELIVERED" && (
                  <p className="mt-3 text-xs text-stone-500">
                    You can now review items from this order in the product page.{" "}
                    <Link to="/shop" className="underline">
                      Browse products
                    </Link>
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default AccountPage;
