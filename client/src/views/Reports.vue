<template>
  <div class="reports">
    <div class="page-header">
      <h2>{{ t("reports.title") }}</h2>
      <p>{{ t("reports.description") }}</p>
    </div>

    <LoadError v-if="error" @retry="loadData" />
    <div v-else-if="loading && !loaded" class="loading">
      {{ t("common.loading") }}
    </div>
    <!-- On reloads keep the content mounted (scroll position, charts) and only dim it -->
    <div v-else :class="{ 'is-busy': loading }" :aria-busy="loading">
      <!-- Quarterly Performance -->
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">{{ t("reports.quarterlyPerformance") }}</h3>
        </div>
        <div class="table-container">
          <table class="reports-table">
            <thead>
              <tr>
                <th>{{ t("reports.quarter") }}</th>
                <th>{{ t("reports.totalOrders") }}</th>
                <th>{{ t("reports.totalRevenue") }}</th>
                <th>{{ t("reports.avgOrderValue") }}</th>
                <th>{{ t("reports.fulfillmentRate") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="q in quarterlyData" :key="q.quarter">
                <td>
                  <strong>{{ q.quarter }}</strong>
                </td>
                <td>{{ q.total_orders }}</td>
                <td>{{ formatCurrency(q.total_revenue) }}</td>
                <td>{{ formatCurrency(q.avg_order_value) }}</td>
                <td>
                  <span :class="getFulfillmentClass(q.fulfillment_rate)">
                    {{ q.fulfillment_rate }}%
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Monthly Trends Chart -->
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">{{ t("reports.monthlyRevenueTrend") }}</h3>
        </div>
        <div class="chart-container">
          <!-- List semantics give each bar accessible text (month + revenue) -->
          <ul
            class="bar-chart"
            :aria-label="t('reports.monthlyRevenueChartLabel')"
          >
            <li
              v-for="month in monthlyData"
              :key="month.month"
              class="bar-wrapper"
            >
              <!-- aria-label on a plain <li> is not reliably announced; use hidden text -->
              <span class="sr-only">
                {{ formatMonth(month.month) }}:
                {{ formatCurrency(month.revenue) }}
              </span>
              <div class="bar-container" aria-hidden="true">
                <div
                  class="bar"
                  :style="{ height: getBarHeight(month.revenue) + 'px' }"
                  :title="formatCurrency(month.revenue)"
                ></div>
              </div>
              <div class="bar-label" aria-hidden="true">
                {{ formatMonth(month.month) }}
              </div>
            </li>
          </ul>
        </div>
      </div>

      <!-- Month-over-Month Comparison -->
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">{{ t("reports.monthOverMonth") }}</h3>
        </div>
        <div class="table-container">
          <table class="reports-table">
            <thead>
              <tr>
                <th>{{ t("reports.month") }}</th>
                <th>{{ t("reports.orders") }}</th>
                <th>{{ t("reports.revenue") }}</th>
                <th>{{ t("reports.change") }}</th>
                <th>{{ t("reports.growthRate") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(month, index) in monthlyData" :key="month.month">
                <td>
                  <strong>{{ formatMonth(month.month) }}</strong>
                </td>
                <td>{{ month.order_count }}</td>
                <td>{{ formatCurrency(month.revenue) }}</td>
                <td>
                  <span
                    v-if="index > 0"
                    :class="
                      getChangeClass(
                        month.revenue,
                        monthlyData[index - 1].revenue,
                      )
                    "
                  >
                    {{
                      getChangeValue(
                        month.revenue,
                        monthlyData[index - 1].revenue,
                      )
                    }}
                  </span>
                  <span v-else>-</span>
                </td>
                <td>
                  <span
                    v-if="index > 0"
                    :class="
                      getChangeClass(
                        month.revenue,
                        monthlyData[index - 1].revenue,
                      )
                    "
                  >
                    {{
                      getGrowthRate(
                        month.revenue,
                        monthlyData[index - 1].revenue,
                      )
                    }}
                  </span>
                  <span v-else>-</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Summary Stats -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">{{ t("reports.totalRevenueYtd") }}</div>
          <div class="stat-value">{{ formatCurrency(totalRevenue) }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ t("reports.avgMonthlyRevenue") }}</div>
          <div class="stat-value">{{ formatCurrency(avgMonthlyRevenue) }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ t("reports.totalOrdersYtd") }}</div>
          <div class="stat-value">{{ totalOrders }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ t("reports.bestQuarter") }}</div>
          <div class="stat-value">{{ bestQuarter }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted, watch } from "vue";
import { api } from "../api";
import LoadError from "../components/LoadError.vue";
import { useFilters } from "../composables/useFilters";
import { useLatestRequest } from "../composables/useLatestRequest";
import { useI18n } from "../composables/useI18n";
import { formatCurrency as formatCurrencyUtil } from "../utils/currency";

const MONTH_KEYS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

export default {
  name: "Reports",
  components: { LoadError },
  setup() {
    const { t, currentCurrency } = useI18n();
    const {
      selectedPeriod,
      selectedLocation,
      selectedCategory,
      selectedStatus,
      getCurrentFilters,
    } = useFilters();

    const loading = ref(true);
    const error = ref(null);
    // True once a load has succeeded; later reloads keep the content visible
    const loaded = ref(false);
    const latest = useLatestRequest();
    const quarterlyData = ref([]);
    const monthlyData = ref([]);

    // Money output follows the selected currency (USD/JPY)
    const formatCurrency = (value) => {
      return formatCurrencyUtil(value, currentCurrency.value);
    };

    const loadData = async () => {
      const isLatest = latest.next();
      try {
        loading.value = true;
        error.value = null;

        const filters = getCurrentFilters();
        // Independent endpoints: fetch in parallel
        const [quarterly, monthly] = await Promise.all([
          api.getQuarterlyReports(filters),
          api.getMonthlyTrends(filters),
        ]);
        if (!isLatest()) return;
        quarterlyData.value = quarterly;
        monthlyData.value = monthly;
        loaded.value = true;
      } catch (err) {
        if (!isLatest()) return;
        console.error(err);
        error.value = t("common.loadFailed");
      } finally {
        // A superseded request must not clear the spinner of the newer one
        if (isLatest()) loading.value = false;
      }
    };

    const totalRevenue = computed(() =>
      monthlyData.value.reduce((sum, m) => sum + m.revenue, 0),
    );

    const avgMonthlyRevenue = computed(() =>
      monthlyData.value.length > 0
        ? totalRevenue.value / monthlyData.value.length
        : 0,
    );

    const totalOrders = computed(() =>
      monthlyData.value.reduce((sum, m) => sum + m.order_count, 0),
    );

    // Quarter with the highest revenue; "-" when there is no data
    const bestQuarter = computed(() => {
      let best = null;
      for (const q of quarterlyData.value) {
        if (
          q.total_revenue > 0 &&
          (!best || q.total_revenue > best.total_revenue)
        ) {
          best = q;
        }
      }
      return best ? best.quarter : "-";
    });

    // Scale reference for the bars, computed once per data change
    const maxRevenue = computed(() =>
      monthlyData.value.reduce((max, m) => Math.max(max, m.revenue), 0),
    );

    // "YYYY-MM" -> localized "<Mon> <YYYY>". Split manually: new Date("YYYY-MM")
    // parses as UTC and can roll back a month in negative-offset timezones.
    const formatMonth = (monthStr) => {
      const parts = typeof monthStr === "string" ? monthStr.split("-") : [];
      const monthIndex = parseInt(parts[1], 10) - 1;
      if (parts.length !== 2 || !MONTH_KEYS[monthIndex]) return monthStr;
      return t("months." + MONTH_KEYS[monthIndex]) + " " + parts[0];
    };

    // Bar height in px (max 200px, matches .bar-container)
    const getBarHeight = (revenue) => {
      if (maxRevenue.value === 0) return 0;
      return (revenue / maxRevenue.value) * 200;
    };

    const getFulfillmentClass = (rate) => {
      if (rate >= 90) {
        return "badge success";
      } else if (rate >= 75) {
        return "badge warning";
      } else {
        return "badge danger";
      }
    };

    const getChangeValue = (current, previous) => {
      const change = current - previous;
      // Keep the sign explicit; the amount goes through the currency helper
      if (change > 0) {
        return "+" + formatCurrency(change);
      } else if (change < 0) {
        return "-" + formatCurrency(Math.abs(change));
      } else {
        return formatCurrency(0);
      }
    };

    const getChangeClass = (current, previous) => {
      const change = current - previous;
      if (change > 0) {
        return "positive-change";
      } else if (change < 0) {
        return "negative-change";
      } else {
        return "";
      }
    };

    const getGrowthRate = (current, previous) => {
      if (previous === 0) {
        return t("reports.notApplicable");
      }

      const rate = ((current - previous) / previous) * 100;
      const sign = rate > 0 ? "+" : "";

      return sign + rate.toFixed(1) + "%";
    };

    onMounted(() => {
      loadData();
    });

    watch(
      [selectedPeriod, selectedLocation, selectedCategory, selectedStatus],
      () => loadData(),
    );

    return {
      loadData,
      t,
      loading,
      error,
      loaded,
      quarterlyData,
      monthlyData,
      totalRevenue,
      avgMonthlyRevenue,
      totalOrders,
      bestQuarter,
      formatCurrency,
      formatMonth,
      getBarHeight,
      getFulfillmentClass,
      getChangeValue,
      getChangeClass,
      getGrowthRate,
    };
  },
};
</script>

<style scoped>
.reports {
  padding: 0;
}

.card {
  background: var(--color-surface);
  border-radius: 12px;
  padding: 1.5rem;
  margin-bottom: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.card-header {
  margin-bottom: 1.5rem;
}

.card-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: var(--color-text-strong);
  margin: 0;
}

.reports-table {
  width: 100%;
  border-collapse: collapse;
}

.reports-table th {
  background: var(--color-surface-muted);
  padding: 0.75rem;
  text-align: left;
  font-weight: 600;
  color: var(--color-text-muted);
  border-bottom: 2px solid var(--color-border);
}

.reports-table td {
  padding: 0.75rem;
  border-bottom: 1px solid var(--color-border);
}

.reports-table tr:hover {
  background: var(--color-surface-muted);
}

.chart-container {
  overflow-x: auto;
  padding: 2rem 1rem;
  min-height: 300px;
}

.bar-chart {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  height: 250px;
  gap: 0.5rem;
}

.bar-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1 1 0;
  min-width: 0;
  max-width: 80px;
}

.bar-container {
  height: 200px;
  display: flex;
  align-items: flex-end;
  width: 100%;
}

.bar {
  width: 100%;
  background: linear-gradient(to top, var(--color-accent), var(--color-accent));
  border-radius: 4px 4px 0 0;
  transition: opacity 0.3s;
}

.bar:hover {
  opacity: 0.8;
}

.bar-label {
  font-size: 0.75rem;
  color: var(--color-text-muted);
  text-align: center;
  transform: rotate(-45deg);
  white-space: nowrap;
  margin-top: 1.5rem;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
  gap: 1rem;
  margin-top: 1.5rem;
}

.stat-card {
  background: var(--color-surface);
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border-left: 4px solid var(--color-accent);
}

.stat-label {
  font-size: 0.875rem;
  color: var(--color-text-muted);
  margin-bottom: 0.5rem;
}

.stat-value {
  font-size: 1.875rem;
  font-weight: 700;
  color: var(--color-text-strong);
}

.badge {
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.875rem;
  font-weight: 500;
}

.badge.success {
  background: var(--color-success-soft-2);
  color: var(--color-success-text-2);
}

.badge.warning {
  background: var(--color-warning-soft-2);
  color: var(--color-warning-text);
}

.badge.danger {
  background: var(--color-danger-soft-2);
  color: var(--color-danger-text);
}

.positive-change {
  color: var(--color-positive);
  font-weight: 600;
}

.negative-change {
  color: var(--color-danger-strong);
  font-weight: 600;
}

.loading {
  text-align: center;
  padding: 3rem;
  color: var(--color-text-muted);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.is-busy {
  opacity: 0.6;
  transition: opacity 0.15s ease;
}
</style>
