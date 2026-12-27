import { create } from "zustand";
import { getMyCart } from "../services/commerceService";
import { useAuthStore } from "./authStore";

export const useCartStore = create((set) => ({
  count: 0,
  refresh: async () => {
    const { token, user } = useAuthStore.getState();

    if (!token || user?.role !== "CUSTOMER") {
      set({ count: 0 });
      return;
    }

    try {
      const response = await getMyCart();
      const items = response.data.data.items ?? [];
      set({ count: items.reduce((sum, item) => sum + item.quantity, 0) });
    } catch {
      set({ count: 0 });
    }
  },
  reset: () => set({ count: 0 }),
}));
