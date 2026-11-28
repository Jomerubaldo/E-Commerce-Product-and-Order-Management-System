import { useEffect, useState } from "react";
import {
  createInventoryMovement,
  getInventoryMovements,
} from "../../services/commerceService";
import {
  getVariants,
  updateVariant,
} from "../../services/catalogService";
import { formatDate, getErrorMessage } from "../../utils/format";

const movementTypes = ["STOCK_IN", "STOCK_OUT", "ADJUSTMENT"];

function Inventory() {
  const [variants, setVariants] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    variantId: "",
    type: "STOCK_IN",
    quantity: "1",
    reason: "",
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = async () => {
    const [variantResponse, movementResponse] = await Promise.all([
      getVariants(),
      getInventoryMovements(),
    ]);
    setVariants(variantResponse.data.data);
    setMovements(movementResponse.data.data);
    setError("");
  };

  useEffect(() => {
    let cancelled = false;

    Promise.all([getVariants(), getInventoryMovements()])
      .then(([variantResponse, movementResponse]) => {
        if (!cancelled) {
          setVariants(variantResponse.data.data);
          setMovements(movementResponse.data.data);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load inventory."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");

    if (!form.variantId) {
      setMessage("Please select a variant.");
      return;
    }

    setBusy(true);

    try {
      await createInventoryMovement({
        variantId: Number(form.variantId),
        type: form.type,
        quantity: Number(form.quantity),
        reason: form.reason.trim() || undefined,
      });
      setMessage("Stock updated.");
      await load();
    } catch (err) {
      setMessage(getErrorMessage(err, "Failed to record stock movement."));
    } finally {
      setBusy(false);
    }
  };

  const handleDirectStock = async (variant, value) => {
    const stock = Number(value);

    if (!Number.isInteger(stock) || stock < 0) return;

    setBusy(true);
    setMessage("");

    try {
      await updateVariant(variant.id, { stock });
      setVariants((current) =>
        current.map((item) => (item.id === variant.id ? { ...item, stock } : item)),
      );
      await load();
      setMessage(`Stock for ${variant.sku} set to ${stock}.`);
    } catch (err) {
      setMessage(getErrorMessage(err, "Failed to update stock."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h2 className="mb-6 text-xl font-semibold">Inventory</h2>

      {message && (
        <p className="mb-4 rounded-md bg-stone-100 px-3 py-2 text-sm text-stone-700">
          {message}
        </p>
      )}
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <form
        onSubmit={handleSubmit}
        className="max-w-xl rounded-lg border border-stone-200 bg-white p-6 shadow-sm"
      >
        <h3 className="font-semibold">Record stock movement</h3>

        <div className="mt-4 space-y-3">
          <select
            value={form.variantId}
            onChange={(event) =>
              setForm({ ...form, variantId: event.target.value })
            }
            className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
          >
            <option value="">Select variant</option>
            {variants.map((variant) => (
              <option key={variant.id} value={variant.id}>
                {variant.product?.name} — {variant.size}/{variant.color} (
                {variant.sku}) — {variant.stock} in stock
              </option>
            ))}
          </select>

          <select
            value={form.type}
            onChange={(event) => setForm({ ...form, type: event.target.value })}
            className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
          >
            {movementTypes.map((type) => (
              <option key={type} value={type}>
                {type.replace("_", " ")}
              </option>
            ))}
          </select>

          <input
            type="number"
            min={0}
            value={form.quantity}
            onChange={(event) =>
              setForm({ ...form, quantity: event.target.value })
            }
            placeholder="Quantity"
            className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
          />

          <input
            value={form.reason}
            onChange={(event) => setForm({ ...form, reason: event.target.value })}
            placeholder="Reason (optional)"
            className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="mt-4 rounded-md bg-neutral-950 px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {busy ? "Saving..." : "Record movement"}
        </button>
      </form>

      <div className="mt-8 overflow-x-auto rounded-lg border border-stone-200">
        <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
          <thead className="bg-stone-50">
            <tr>
              {["Product", "Variant", "Stock", "Adjust"].map((label) => (
                <th
                  key={label}
                  className="px-4 py-3 font-semibold uppercase tracking-wider text-stone-600"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 bg-white">
            {loading && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-stone-500">
                  Loading inventory...
                </td>
              </tr>
            )}
            {!loading && variants.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-stone-500">
                  No variants found. Add variants in the Products page.
                </td>
              </tr>
            )}
            {!loading &&
              variants.map((variant) => (
                <tr key={variant.id}>
                  <td className="px-4 py-3">{variant.product?.name}</td>
                  <td className="px-4 py-3">
                    {variant.size}/{variant.color}
                    <p className="text-xs text-stone-400">{variant.sku}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold">{variant.stock}</td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={0}
                      defaultValue={variant.stock}
                      onBlur={(event) =>
                        handleDirectStock(variant, event.target.value)
                      }
                      className="w-24 rounded border border-stone-300 px-2 py-1 text-sm"
                    />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8">
        <h3 className="text-lg font-semibold">Stock movement history</h3>

        {movements.length === 0 ? (
          <p className="mt-2 text-sm text-stone-500">No movements recorded.</p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-lg border border-stone-200">
            <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
              <thead className="bg-stone-50">
                <tr>
                  {["Date", "Variant", "Type", "Qty", "Reason", "By"].map(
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
                {movements.map((movement) => (
                  <tr key={movement.id}>
                    <td className="px-4 py-3 text-stone-500">
                      {formatDate(movement.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      {movement.variant?.sku}
                      <p className="text-xs text-stone-400">
                        {movement.variant?.product?.name}
                      </p>
                    </td>
                    <td className="px-4 py-3">{movement.type}</td>
                    <td className="px-4 py-3">{movement.quantity}</td>
                    <td className="px-4 py-3 text-stone-500">
                      {movement.reason || "—"}
                    </td>
                    <td className="px-4 py-3 text-stone-500">
                      {movement.actor?.name || "System"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default Inventory;
