import { ref, computed, watch } from "vue";

const STORAGE_KEY = "theme";

// Saved choice wins; otherwise follow the OS preference.
// localStorage can throw (privacy mode, blocked storage), so guard it.
function getInitialTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // ignore and fall through to system preference
  }
  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  return prefersDark ? "dark" : "light";
}

const theme = ref(getInitialTheme());

function applyTheme(value) {
  document.documentElement.setAttribute("data-theme", value);
}

// Apply synchronously at module load (imported in main.js before mount) so
// the first paint already has the right theme. `flush: "sync"` keeps the
// attribute and storage in step with every change.
applyTheme(theme.value);
watch(
  theme,
  (value) => {
    applyTheme(value);
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // persistence is best-effort
    }
  },
  { flush: "sync" },
);

export function useTheme() {
  const isDark = computed(() => theme.value === "dark");

  const toggleTheme = () => {
    theme.value = theme.value === "dark" ? "light" : "dark";
  };

  return { theme, isDark, toggleTheme };
}
