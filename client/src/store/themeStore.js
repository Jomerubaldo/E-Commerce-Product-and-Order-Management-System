import { create } from "zustand";

const STORAGE_KEY = "jcm-theme";

const systemPrefersDark = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-color-scheme: dark)").matches;

const resolveTheme = (theme) =>
  theme === "system" ? (systemPrefersDark() ? "dark" : "light") : theme;

const applyTheme = (theme) => {
  if (typeof document === "undefined") return "light";

  const resolved = resolveTheme(theme);
  document.documentElement.classList.toggle("dark", resolved === "dark");
  document.documentElement.style.colorScheme = resolved;

  return resolved;
};

const readStoredTheme = () => {
  if (typeof window === "undefined") return "system";

  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === "light" || stored === "dark" ? stored : "system";
};

export const useThemeStore = create((set, get) => ({
  theme: readStoredTheme(),
  resolved: resolveTheme(readStoredTheme()),
  setTheme: (theme) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Storage can be unavailable (private mode); the theme still applies.
    }

    const resolved = applyTheme(theme);
    set({ theme, resolved });
  },
  toggleTheme: () => {
    const next = get().resolved === "dark" ? "light" : "dark";
    get().setTheme(next);
  },
  syncSystem: () => {
    if (get().theme === "system") {
      set({ resolved: applyTheme("system") });
    }
  },
}));

// Apply the saved preference as soon as this module is imported so the first
// render already has the correct palette (index.html has an inline fallback for
// the very first paint).
applyTheme(readStoredTheme());

if (typeof window !== "undefined") {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", () => {
    useThemeStore.getState().syncSystem();
  });
}
