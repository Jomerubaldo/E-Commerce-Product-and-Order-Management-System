// zustand global state management.
// persist automatic save/restore to the localStorage.
// set ang ginagamit para baguhin ang state.
/* pinaka purpose to store sa localStorage yung token at user
at kapag nag refresh is alam ng browser kung sino ang naka open.
*/
import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useAuthStore = create(
  persist(
    (set) => ({
      token: null,
      user: null,
      setAuth: ({ token, user }) => set({ token, user }),
      setUser: (user) => set({ user }),
      logout: () => set({ token: null, user: null }),
    }),
    { name: "jcm-store-auth" },
  ),
);
