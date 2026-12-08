<template>
  <div class="app">
    <!-- One sticky wrapper so the header can grow/wrap without a fixed offset for the filter bar -->
    <div class="sticky-chrome">
      <header class="top-nav">
        <div class="nav-container">
          <div class="logo">
            <h1>{{ t("nav.companyName") }}</h1>
            <span class="subtitle">{{ t("nav.subtitle") }}</span>
          </div>
          <nav class="nav-tabs">
            <router-link to="/" :class="{ active: $route.path === '/' }">
              {{ t("nav.overview") }}
            </router-link>
            <router-link
              to="/inventory"
              :class="{ active: $route.path === '/inventory' }"
            >
              {{ t("nav.inventory") }}
            </router-link>
            <router-link
              to="/orders"
              :class="{ active: $route.path === '/orders' }"
            >
              {{ t("nav.orders") }}
            </router-link>
            <router-link
              to="/spending"
              :class="{ active: $route.path === '/spending' }"
            >
              {{ t("nav.finance") }}
            </router-link>
            <router-link
              to="/demand"
              :class="{ active: $route.path === '/demand' }"
            >
              {{ t("nav.demandForecast") }}
            </router-link>
            <router-link
              to="/restocking"
              :class="{ active: $route.path === '/restocking' }"
            >
              {{ t("nav.restocking") }}
            </router-link>
            <router-link
              to="/reports"
              :class="{ active: $route.path === '/reports' }"
            >
              {{ t("nav.reports") }}
            </router-link>
          </nav>
          <div class="nav-actions">
            <ThemeToggle />
            <LanguageSwitcher />
            <ProfileMenu
              @show-profile-details="showProfileDetails = true"
              @show-tasks="showTasks = true"
            />
          </div>
        </div>
      </header>
      <FilterBar />
    </div>
    <main class="main-content">
      <router-view />
    </main>

    <ProfileDetailsModal
      :is-open="showProfileDetails"
      @close="showProfileDetails = false"
    />

    <TasksModal
      :is-open="showTasks"
      :tasks="tasks"
      @close="showTasks = false"
      @add-task="addTask"
      @delete-task="deleteTask"
      @toggle-task="toggleTask"
    />
  </div>
</template>

<script>
import { ref, onMounted, computed } from "vue";
import { api } from "./api";
import { useAuth } from "./composables/useAuth";
import { useI18n } from "./composables/useI18n";
import FilterBar from "./components/FilterBar.vue";
import ProfileMenu from "./components/ProfileMenu.vue";
import ProfileDetailsModal from "./components/ProfileDetailsModal.vue";
import TasksModal from "./components/TasksModal.vue";
import LanguageSwitcher from "./components/LanguageSwitcher.vue";
import ThemeToggle from "./components/ThemeToggle.vue";

export default {
  name: "App",
  components: {
    FilterBar,
    ProfileMenu,
    ProfileDetailsModal,
    TasksModal,
    LanguageSwitcher,
    ThemeToggle,
  },
  setup() {
    const { currentUser } = useAuth();
    const { t } = useI18n();
    const showProfileDetails = ref(false);
    const showTasks = ref(false);
    const apiTasks = ref([]);

    // Merge mock tasks from currentUser with API tasks
    const tasks = computed(() => {
      return [...currentUser.value.tasks, ...apiTasks.value];
    });

    const loadTasks = async () => {
      try {
        apiTasks.value = await api.getTasks();
      } catch (err) {
        console.error("Failed to load tasks:", err);
      }
    };

    const addTask = async (taskData) => {
      try {
        const newTask = await api.createTask(taskData);
        // Add new task to the beginning of the array
        apiTasks.value.unshift(newTask);
      } catch (err) {
        console.error("Failed to add task:", err);
      }
    };

    const deleteTask = async (taskId) => {
      try {
        // Check if it's a mock task (from currentUser)
        const isMockTask = currentUser.value.tasks.some((t) => t.id === taskId);

        if (isMockTask) {
          // Remove from mock tasks
          const index = currentUser.value.tasks.findIndex(
            (t) => t.id === taskId,
          );
          if (index !== -1) {
            currentUser.value.tasks.splice(index, 1);
          }
        } else {
          // Remove from API tasks
          await api.deleteTask(taskId);
          apiTasks.value = apiTasks.value.filter((t) => t.id !== taskId);
        }
      } catch (err) {
        console.error("Failed to delete task:", err);
      }
    };

    const toggleTask = async (taskId) => {
      try {
        // Check if it's a mock task (from currentUser)
        const mockTask = currentUser.value.tasks.find((t) => t.id === taskId);

        if (mockTask) {
          // Toggle mock task status
          mockTask.status =
            mockTask.status === "pending" ? "completed" : "pending";
        } else {
          // Toggle API task
          const updatedTask = await api.toggleTask(taskId);
          const index = apiTasks.value.findIndex((t) => t.id === taskId);
          if (index !== -1) {
            apiTasks.value[index] = updatedTask;
          }
        }
      } catch (err) {
        console.error("Failed to toggle task:", err);
      }
    };

    onMounted(loadTasks);

    return {
      t,
      showProfileDetails,
      showTasks,
      tasks,
      addTask,
      deleteTask,
      toggleTask,
    };
  },
};
</script>

<style>
/*
 * Theme tokens. Light values equal the original hardcoded slate palette.
 * Dark overrides apply when useTheme sets data-theme="dark" on <html>.
 * Status pastels use *-soft/-text/-border tokens; solid accents stay hardcoded.
 */
:root {
  color-scheme: light; /* native inputs, scrollbars follow the theme */
  --color-bg: #f8fafc;
  --color-surface: #ffffff;
  --color-surface-muted: #f8fafc; /* table head, hover rows, filter bar */
  --color-surface-hover: #f1f5f9;
  --color-text-strong: #0f172a; /* headings, values */
  --color-text: #1e293b;
  --color-text-body: #334155; /* table cells, buttons */
  --color-text-secondary: #475569;
  --color-text-muted: #64748b;
  --color-text-subtle: #94a3b8;
  --color-border: #e2e8f0;
  --color-border-strong: #cbd5e1;
  --color-border-subtle: #f1f5f9; /* table row separators */
  --color-header-bg: #ffffff;
  --color-accent: #2563eb;
  --color-accent-soft: #eff6ff; /* active nav tab, selected rows */
  --color-shadow: rgba(0, 0, 0, 0.06);
  --color-overlay: rgba(0, 0, 0, 0.5);
  --color-success-soft: #d1fae5;
  --color-success-text: #065f46;
  --color-success-border: #a7f3d0;
  --color-warning-soft: #fed7aa;
  --color-warning-text: #92400e;
  --color-warning-border: #fdba74;
  --color-danger-soft: #fecaca;
  --color-danger-text: #991b1b;
  --color-danger-border: #fca5a5;
  --color-success-strong: #059669; /* saturated text on surfaces */
  --color-danger-strong: #dc2626;
  --color-warning-strong: #ea580c;
  --color-amber-strong: #f59e0b;
  --color-emerald-strong: #10b981;
  --color-positive: #16a34a;
  --color-purple-soft: #f5f3ff;
  --color-purple-border: #c4b5fd;
  --color-info-soft: #dbeafe;
  --color-info-text: #1e40af;
  --color-info-border: #bfdbfe;
  --color-neutral-soft: #e0e7ff; /* gray/indigo badges (stable) */
  --color-neutral-text: #3730a3;
  --color-chart-primary: #0f172a;
  --color-chart-muted: #64748b;
  --color-chart-grid: #e2e8f0;
  --color-chart-label: #64748b;
  --color-chart-track: #f1f5f9; /* empty bar track */
  --color-shadow-nav: rgba(0, 0, 0, 0.05); /* top-nav hairline shadow */
  --color-success-soft-2: #dcfce7; /* lighter pastel variants used by badges and callouts */
  --color-success-text-2: #166534;
  --color-warning-soft-2: #fef3c7;
  --color-danger-soft-2: #fee2e2;
  --color-success-faint: #f0fdf4;
  --color-warning-faint: #fffbeb;
  --color-danger-faint: #fef2f2;
  --color-success-border-strong: #86efac;
  --color-warning-border-strong: #fcd34d;
  --color-info-border-strong: #93c5fd;
  --color-warning-border-soft: #fed7aa;
  --color-danger-border-soft: #fecaca;
  --color-shadow-modal: rgba(0, 0, 0, 0.15);
  --color-surface-active: #e2e8f0; /* pressed/hover on muted buttons */
}

html[data-theme="dark"] {
  color-scheme: dark;
  --color-bg: #0f172a;
  --color-surface: #1e293b;
  --color-surface-muted: #162033;
  --color-surface-hover: #334155;
  --color-text-strong: #f8fafc;
  --color-text: #e2e8f0;
  --color-text-body: #e2e8f0;
  --color-text-secondary: #cbd5e1;
  --color-text-muted: #94a3b8;
  --color-text-subtle: #64748b;
  --color-border: #334155;
  --color-border-strong: #475569;
  --color-border-subtle: #273449;
  --color-header-bg: #1e293b;
  --color-accent: #60a5fa;
  --color-accent-soft: rgba(96, 165, 250, 0.16);
  --color-shadow: rgba(0, 0, 0, 0.35);
  --color-overlay: rgba(0, 0, 0, 0.65);
  --color-success-soft: rgba(52, 211, 153, 0.16);
  --color-success-text: #6ee7b7;
  --color-success-border: rgba(52, 211, 153, 0.4);
  --color-warning-soft: rgba(251, 146, 60, 0.16);
  --color-warning-text: #fdba74;
  --color-warning-border: rgba(251, 146, 60, 0.4);
  --color-danger-soft: rgba(248, 113, 113, 0.16);
  --color-danger-text: #fca5a5;
  --color-danger-border: rgba(248, 113, 113, 0.4);
  --color-success-strong: #34d399;
  --color-danger-strong: #f87171;
  --color-warning-strong: #fb923c;
  --color-amber-strong: #fbbf24;
  --color-emerald-strong: #34d399;
  --color-positive: #4ade80;
  --color-purple-soft: rgba(167, 139, 250, 0.16);
  --color-purple-border: rgba(167, 139, 250, 0.4);
  --color-info-soft: rgba(96, 165, 250, 0.16);
  --color-info-text: #93c5fd;
  --color-info-border: rgba(96, 165, 250, 0.4);
  --color-neutral-soft: rgba(148, 163, 184, 0.18);
  --color-neutral-text: #cbd5e1;
  --color-chart-primary: #94a3b8;
  --color-chart-muted: #64748b;
  --color-chart-grid: #334155;
  --color-chart-label: #94a3b8;
  --color-chart-track: #334155;
  --color-shadow-nav: rgba(0, 0, 0, 0.35);
  --color-success-soft-2: rgba(52, 211, 153, 0.16);
  --color-success-text-2: #6ee7b7;
  --color-warning-soft-2: rgba(251, 146, 60, 0.16);
  --color-danger-soft-2: rgba(248, 113, 113, 0.16);
  --color-success-faint: rgba(52, 211, 153, 0.1);
  --color-warning-faint: rgba(251, 146, 60, 0.1);
  --color-danger-faint: rgba(248, 113, 113, 0.1);
  --color-success-border-strong: rgba(52, 211, 153, 0.4);
  --color-warning-border-strong: rgba(251, 146, 60, 0.4);
  --color-info-border-strong: rgba(96, 165, 250, 0.4);
  --color-warning-border-soft: rgba(251, 146, 60, 0.4);
  --color-danger-border-soft: rgba(248, 113, 113, 0.4);
  --color-shadow-modal: rgba(0, 0, 0, 0.55);
  --color-surface-active: #475569;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family:
    "Inter",
    -apple-system,
    BlinkMacSystemFont,
    "Segoe UI",
    Roboto,
    Oxygen,
    Ubuntu,
    Cantarell,
    sans-serif;
  background: var(--color-bg);
  color: var(--color-text);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.top-nav {
  background: var(--color-header-bg);
  border-bottom: 1px solid var(--color-border);
  box-shadow: 0 1px 3px 0 var(--color-shadow-nav);
}

/* Header + filter bar stick together; height may vary when the header wraps */
.sticky-chrome {
  position: sticky;
  top: 0;
  z-index: 100;
}

.nav-container {
  max-width: 1600px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  column-gap: 1rem;
  padding: 0 2rem;
  min-height: 70px;
}

.nav-container > .nav-tabs {
  margin-left: auto;
  /* Shrinks (and scrolls) before the actions can be pushed down */
  flex: 0 1 auto;
}

.nav-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 1rem;
}

.logo {
  flex-shrink: 0;
}

.logo {
  display: flex;
  align-items: baseline;
  gap: 0.75rem;
}

.logo h1 {
  font-size: 1.375rem;
  font-weight: 700;
  color: var(--color-text-strong);
  letter-spacing: -0.025em;
}

.subtitle {
  font-size: 0.813rem;
  color: var(--color-text-muted);
  font-weight: 400;
  padding-left: 0.75rem;
  border-left: 1px solid var(--color-border);
}

.nav-tabs {
  display: flex;
  gap: 0.25rem;
  min-width: 0;
  /* Tabs scroll inside the nav instead of widening the page */
  overflow-x: auto;
  scrollbar-width: none;
}

.nav-tabs::-webkit-scrollbar {
  display: none;
}

.nav-tabs a {
  white-space: nowrap;
}

.nav-tabs a:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: -2px;
}

.nav-tabs a {
  padding: 0.625rem 1.25rem;
  color: var(--color-text-muted);
  text-decoration: none;
  font-weight: 500;
  font-size: 0.938rem;
  border-radius: 6px;
  transition: all 0.2s ease;
  position: relative;
}

.nav-tabs a:hover {
  color: var(--color-text-strong);
  background: var(--color-surface-hover);
}

.nav-tabs a.active {
  color: var(--color-accent);
  background: var(--color-accent-soft);
}

.nav-tabs a.active::after {
  content: "";
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: var(--color-accent);
}

/* The nav row is capped at the content max-width, so logo + subtitle + seven tabs +
   actions never fit on one line. Wide screens keep one row by hiding the subtitle;
   at 1500px and below the tabs move to their own full-width row instead. */
@media (min-width: 1501px) {
  .subtitle {
    display: none;
  }
}

@media (max-width: 1500px) {
  .nav-container {
    flex-wrap: wrap;
    row-gap: 0.25rem;
  }

  .nav-container > .nav-tabs {
    order: 3;
    flex: 1 1 100%;
    margin-left: 0;
  }

  .nav-container > .nav-actions {
    margin-left: auto;
  }
}

/* Narrow widths: drop the subtitle and tighten padding */
@media (max-width: 1100px) {
  .subtitle {
    display: none;
  }

  .nav-container {
    padding: 0.5rem 1rem;
  }
}

/* On phones the stacked header + filters would cover too much; let them scroll away */
@media (max-width: 768px) {
  .sticky-chrome {
    position: static;
  }

  .main-content {
    padding: 1rem;
  }
}

.main-content {
  flex: 1;
  max-width: 1600px;
  width: 100%;
  margin: 0 auto;
  padding: 1.5rem 2rem;
}

.page-header {
  margin-bottom: 1.5rem;
}

.page-header h2 {
  font-size: 1.875rem;
  font-weight: 700;
  color: var(--color-text-strong);
  margin-bottom: 0.375rem;
  letter-spacing: -0.025em;
}

.page-header p {
  color: var(--color-text-muted);
  font-size: 0.938rem;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1.25rem;
  margin-bottom: 1.5rem;
}

.stat-card {
  background: var(--color-surface);
  padding: 1.25rem;
  border-radius: 10px;
  border: 1px solid var(--color-border);
  transition: all 0.2s ease;
}

.stat-card:hover {
  border-color: var(--color-border-strong);
  box-shadow: 0 4px 12px var(--color-shadow);
}

.stat-label {
  color: var(--color-text-muted);
  font-size: 0.875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 0.625rem;
}

.stat-value {
  font-size: 2.25rem;
  font-weight: 700;
  color: var(--color-text-strong);
  letter-spacing: -0.025em;
}

.stat-card.warning .stat-value {
  color: var(--color-warning-strong);
}

.stat-card.success .stat-value {
  color: var(--color-success-strong);
}

.stat-card.danger .stat-value {
  color: var(--color-danger-strong);
}

.stat-card.info .stat-value {
  color: var(--color-accent);
}

.card {
  background: var(--color-surface);
  border-radius: 10px;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  margin-bottom: 1.25rem;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
  padding-bottom: 0.875rem;
  border-bottom: 1px solid var(--color-border);
}

.card-title {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-text-strong);
  letter-spacing: -0.025em;
}

.table-container {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
}

thead {
  background: var(--color-surface-muted);
  border-top: 1px solid var(--color-border);
  border-bottom: 1px solid var(--color-border);
}

th {
  text-align: left;
  padding: 0.5rem 0.75rem;
  font-weight: 600;
  color: var(--color-text-secondary);
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

td {
  padding: 0.5rem 0.75rem;
  border-top: 1px solid var(--color-border-subtle);
  color: var(--color-text-body);
  font-size: 0.875rem;
}

tbody tr {
  transition: background-color 0.15s ease;
}

tbody tr:hover {
  background: var(--color-surface-muted);
}

.badge {
  display: inline-block;
  padding: 0.313rem 0.75rem;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.025em;
}

.badge.success {
  background: var(--color-success-soft);
  color: var(--color-success-text);
}

.badge.warning {
  background: var(--color-warning-soft);
  color: var(--color-warning-text);
}

.badge.danger {
  background: var(--color-danger-soft);
  color: var(--color-danger-text);
}

.badge.info {
  background: var(--color-info-soft);
  color: var(--color-info-text);
}

.badge.increasing {
  background: var(--color-success-soft);
  color: var(--color-success-text);
}

.badge.decreasing {
  background: var(--color-danger-soft);
  color: var(--color-danger-text);
}

.badge.stable {
  background: var(--color-neutral-soft);
  color: var(--color-neutral-text);
}

.badge.high {
  background: var(--color-danger-soft);
  color: var(--color-danger-text);
}

.badge.medium {
  background: var(--color-warning-soft);
  color: var(--color-warning-text);
}

.badge.low {
  background: var(--color-info-soft);
  color: var(--color-info-text);
}

.loading {
  text-align: center;
  padding: 3rem;
  color: var(--color-text-muted);
  font-size: 0.938rem;
}

.error {
  background: var(--color-danger-faint);
  border: 1px solid var(--color-danger-border-soft);
  color: var(--color-danger-text);
  padding: 1rem;
  border-radius: 8px;
  margin: 1rem 0;
  font-size: 0.938rem;
}
</style>
