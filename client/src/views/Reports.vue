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
          <h3 class="card-title">{{ t("reports.quarterly.title") }}</h3>
        </div>
        <div class="table-container">
          <table class="reports-table">
            <thead>
              <tr>
                <th>{{ t("reports.quarterly.quarter") }}</th>
                <th>{{ t("reports.quarterly.totalOrders") }}</th>
                <th>{{ t("reports.quarterly.totalRevenue") }}</th>
                <th>{{ t("reports.quarterly.avgOrderValue") }}</th>
                <th>{{ t("reports.quarterly.fulfillmentRate") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="q in quarterlyData" :key="q.quarter">
                <td>
                  <strong>{{ formatQuarter(q.quarter) }}</strong>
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
          <h3 class="card-title">{{ t("reports.monthlyTrend.title") }}</h3>
        </div>
        <div class="chart-container">
          <div
            class="bar-chart"
            role="img"
            :aria-label="t('reports.monthlyTrend.chartLabel')"
          >
            <div
              v-for="month in monthlyData"
              :key="month.month"
              class="bar-wrapper"
            >
              <div class="bar-container">
                <div
                  class="bar"
                  :style="{ height: getBarHeight(month.revenue) + 'px' }"
                  :title="
                    t('reports.monthlyTrend.barTitle', {
                      month: formatMonth(month.month),
                      revenue: formatCurrency(month.revenue),
                    })
                  "
                ></div>
              </div>
              <div class="bar-label">{{ formatMonth(month.month) }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Month-over-Month Comparison -->
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">{{ t("reports.monthOverMonth.title") }}</h3>
        </div>
        <div class="table-container">
          <table class="reports-table">
            <thead>
              <tr>
                <th>{{ t("reports.monthOverMonth.month") }}</th>
                <th>{{ t("reports.monthOverMonth.orders") }}</th>
                <th>{{ t("reports.monthOverMonth.revenue") }}</th>
                <th>{{ t("reports.monthOverMonth.change") }}</th>
                <th>{{ t("reports.monthOverMonth.growthRate") }}</th>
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
          <div class="stat-label">{{ t("reports.stats.totalRevenueYtd") }}</div>
          <div class="stat-value">{{ formatCurrency(totalRevenue) }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ t("reports.stats.avgMonthlyRevenue") }}</div>
          <div class="stat-value">{{ formatCurrency(avgMonthlyRevenue) }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ t("reports.stats.totalOrdersYtd") }}</div>
          <div class="stat-value">{{ totalOrders }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ t("reports.stats.bestQuarter") }}</div>
          <div class="stat-value">{{ formatQuarter(bestQuarter) }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, onMounted } from "vue";
import { api } from "../api";
import LoadError from "../components/LoadError.vue";
import { useLatestRequest } from "../composables/useLatestRequest";
import { useI18n } from "../composables/useI18n";
import { formatCurrency as formatCurrencyUtil } from "../utils/currency";

export default {
  name: "Reports",
  components: { LoadError },
  setup() {
    const { t, currentCurrency } = useI18n();

    const loading = ref(true);
    const error = ref(null);
    // True once a load has succeeded; later reloads keep the content visible
    const loaded = ref(false);
    const latest = useLatestRequest();
    const quarterlyData = ref([]);
    const monthlyData = ref([]);
    const totalRevenue = ref(0);
    const avgMonthlyRevenue = ref(0);
    const totalOrders = ref(0);
    const bestQuarter = ref("");

    // Money output follows the selected currency (USD/JPY)
    const formatCurrency = (value) => {
      return formatCurrencyUtil(value, currentCurrency.value);
    };

    const loadData = async () => {
      const isLatest = latest.next();
      try {
        loading.value = true;
        error.value = null;

        // Independent endpoints: fetch in parallel
        const [quarterly, monthly] = await Promise.all([
          api.getQuarterlyReports(),
          api.getMonthlyTrends(),
        ]);
        if (!isLatest()) return;
        quarterlyData.value = quarterly;
        monthlyData.value = monthly;

        calculateSummaryStats();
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

    const calculateSummaryStats = () => {
      // Calculate total revenue
      let total = 0;
      for (let i = 0; i < monthlyData.value.length; i++) {
        total = total + monthlyData.value[i].revenue;
      }
      totalRevenue.value = total;

      // Calculate average monthly revenue
      if (monthlyData.value.length > 0) {
        avgMonthlyRevenue.value = total / monthlyData.value.length;
      } else {
        avgMonthlyRevenue.value = 0;
      }

      // Calculate total orders
      let orders = 0;
      for (let i = 0; i < monthlyData.value.length; i++) {
        orders = orders + monthlyData.value[i].order_count;
      }
      totalOrders.value = orders;

      // Find best quarter
      let bestQ = "";
      let bestRevenue = 0;
      for (let i = 0; i < quarterlyData.value.length; i++) {
        if (quarterlyData.value[i].total_revenue > bestRevenue) {
          bestRevenue = quarterlyData.value[i].total_revenue;
          bestQ = quarterlyData.value[i].quarter;
        }
      }
      bestQuarter.value = bestQ;
    };

    const formatMonth = (monthStr) => {
      // Convert YYYY-MM to a localized label ("Jan 2025" / "2025年1月")
      if (typeof monthStr !== "string") return "";
      const [year, month] = monthStr.split("-");
      const monthKeys = [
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
      const key = monthKeys[parseInt(month, 10) - 1];
      // Unknown month: show the raw value instead of "undefined"
      if (!key) return monthStr;
      return t("reports.monthLabel", { month: t(`months.${key}`), year });
    };

    // The API sends quarters as "Q1-2025"; render them per locale
    const formatQuarter = (quarterStr) => {
      const match = /^Q(\d)-(\d{4})$/.exec(quarterStr || "");
      if (!match) return quarterStr || "";
      return t("reports.quarterLabel", { quarter: match[1], year: match[2] });
    };

    const getBarHeight = (revenue) => {
      // Calculate bar height (max height 200px)
      let maxRevenue = 0;
      for (let i = 0; i < monthlyData.value.length; i++) {
        if (monthlyData.value[i].revenue > maxRevenue) {
          maxRevenue = monthlyData.value[i].revenue;
        }
      }

      if (maxRevenue === 0) {
        return 0;
      }

      return (revenue / maxRevenue) * 200;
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
        return t("common.notAvailable");
      }

      const rate = ((current - previous) / previous) * 100;
      const sign = rate > 0 ? "+" : "";

      return sign + rate.toFixed(1) + "%";
    };

    onMounted(() => {
      loadData();
    });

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
      formatQuarter,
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
  padding: 2rem 1rem;
  min-height: 300px;
}

.bar-chart {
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
  flex: 1;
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
  background: linear-gradient(to top, #3b82f6, #60a5fa);
  border-radius: 4px 4px 0 0;
  transition: all 0.3s;
  cursor: pointer;
}

.bar:hover {
  background: linear-gradient(to top, #2563eb, #3b82f6);
}

.bar-label {
  margin-top: 0.5rem;
  font-size: 0.75rem;
  color: var(--color-text-muted);
  text-align: center;
  transform: rotate(-45deg);
  white-space: nowrap;
  margin-top: 1.5rem;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1rem;
  margin-top: 1.5rem;
}

.stat-card {
  background: var(--color-surface);
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border-left: 4px solid #3b82f6;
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

.error {
  background: var(--color-danger-soft-2);
  color: var(--color-danger-text);
  padding: 1rem;
  border-radius: 8px;
  margin: 1rem 0;
}

.is-busy {
  opacity: 0.6;
  transition: opacity 0.15s ease;
}
</style>
