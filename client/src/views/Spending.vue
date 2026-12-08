<template>
  <div class="spending">
    <div class="page-header">
      <h2>{{ t("finance.title") }}</h2>
      <p>{{ t("finance.description") }}</p>
    </div>

    <LoadError v-if="error" @retry="loadData" />
    <div v-else-if="loading && !loaded" class="loading">
      {{ t("common.loading") }}
    </div>
    <!-- On reloads keep the content mounted (scroll position, charts) and only dim it -->
    <div v-else :class="{ 'is-busy': loading }" :aria-busy="loading">
      <!-- Revenue & Financial KPIs -->
      <div class="stats-grid-finance">
        <div class="stat-card revenue-card">
          <div class="stat-label">{{ t("finance.totalRevenue") }}</div>
          <div class="stat-value">
            {{ formatCurrency(revenueMetrics.totalRevenue) }}
          </div>
          <div class="stat-change positive">
            <span class="change-icon">↑</span>
            {{ t("finance.fromOrders", { count: revenueMetrics.orderCount }) }}
          </div>
        </div>
        <div class="stat-card cost-card">
          <div class="stat-label">{{ t("finance.totalCosts") }}</div>
          <div class="stat-value">{{ formatCurrency(totalCosts) }}</div>
          <div class="stat-meta">{{ t("finance.costBreakdown") }}</div>
        </div>
        <div class="stat-card profit-card">
          <div class="stat-label">{{ t("finance.netProfit") }}</div>
          <div class="stat-value">{{ formatCurrency(netProfit) }}</div>
          <div class="stat-meta">
            {{ profitMargin }}% {{ t("finance.margin") }}
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ t("finance.avgOrderValue") }}</div>
          <div class="stat-value">
            {{ formatCurrency(revenueMetrics.avgOrderValue) }}
          </div>
          <div class="stat-meta">{{ t("finance.perOrderRevenue") }}</div>
        </div>
      </div>

      <!-- Monthly Revenue vs Cost Chart -->
      <div class="card chart-card">
        <div class="card-header">
          <h3 class="card-title">{{ t("finance.revenueVsCosts.title") }}</h3>
          <div class="chart-legend">
            <span class="legend-item"
              ><span class="legend-dot revenue-color"></span
              >{{ t("finance.revenueVsCosts.revenue") }}</span
            >
            <span class="legend-item"
              ><span class="legend-dot cost-color"></span
              >{{ t("finance.revenueVsCosts.costs") }}</span
            >
          </div>
        </div>
        <div class="chart-container">
          <!-- Visual bars are hover-only; the hidden table below carries the values -->
          <div class="bar-chart" aria-hidden="true">
            <div class="y-axis">
              <span>{{ formatAxisK(maxRevenueValue) }}</span>
              <span>{{ formatAxisK(Math.round(maxRevenueValue * 0.75)) }}</span>
              <span>{{ formatAxisK(Math.round(maxRevenueValue * 0.5)) }}</span>
              <span>{{ formatAxisK(Math.round(maxRevenueValue * 0.25)) }}</span>
              <span>{{ formatCurrency(0) }}</span>
            </div>
            <div class="chart-area">
              <div
                v-for="month in monthlyRevenue"
                :key="month.month"
                class="bar-group-revenue"
              >
                <div class="revenue-bars">
                  <div
                    class="revenue-bar"
                    :style="{
                      height: getRevenueBarHeight(month.revenue) + '%',
                    }"
                    :title="`${t('finance.revenueVsCosts.revenue')}: ${formatCurrency(month.revenue)}`"
                  ></div>
                  <div
                    class="cost-bar"
                    :style="{ height: getRevenueBarHeight(month.costs) + '%' }"
                    :title="`${t('finance.revenueVsCosts.costs')}: ${formatCurrency(month.costs)}`"
                  ></div>
                </div>
                <span class="bar-label">{{ translateMonth(month.month) }}</span>
              </div>
            </div>
          </div>
          <table class="sr-only">
            <caption>
              {{
                t("finance.revenueVsCosts.title")
              }}
            </caption>
            <thead>
              <tr>
                <th>{{ t("reports.month") }}</th>
                <th>{{ t("finance.revenueVsCosts.revenue") }}</th>
                <th>{{ t("finance.revenueVsCosts.costs") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="month in monthlyRevenue" :key="month.month">
                <td>{{ translateMonth(month.month) }}</td>
                <td>{{ formatCurrency(month.revenue) }}</td>
                <td>{{ formatCurrency(month.costs) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Monthly Cost Flow Chart -->
      <div class="card chart-card">
        <div class="card-header">
          <h3 class="card-title">{{ t("finance.monthlyCostFlow.title") }}</h3>
          <div class="chart-legend">
            <span class="legend-item"
              ><span class="legend-dot procurement"></span
              >{{ t("finance.monthlyCostFlow.procurement") }}</span
            >
            <span class="legend-item"
              ><span class="legend-dot operational"></span
              >{{ t("finance.monthlyCostFlow.operational") }}</span
            >
            <span class="legend-item"
              ><span class="legend-dot labor"></span
              >{{ t("finance.monthlyCostFlow.labor") }}</span
            >
            <span class="legend-item"
              ><span class="legend-dot overhead"></span
              >{{ t("finance.monthlyCostFlow.overhead") }}</span
            >
          </div>
        </div>
        <div class="chart-container">
          <div class="bar-chart">
            <div class="y-axis">
              <span>{{ formatAxisK(25) }}</span>
              <span>{{ formatAxisK(20) }}</span>
              <span>{{ formatAxisK(15) }}</span>
              <span>{{ formatAxisK(10) }}</span>
              <span>{{ formatAxisK(5) }}</span>
              <span>{{ formatCurrency(0) }}</span>
            </div>
            <div class="chart-area">
              <div
                v-for="month in monthlySpending"
                :key="month.month"
                class="bar-group"
              >
                <button
                  type="button"
                  class="stacked-bar"
                  :aria-label="
                    t('finance.monthlyCostFlow.barLabel', {
                      month: translateMonth(month.month),
                      total: formatCurrency(getMonthTotal(month)),
                    })
                  "
                  @click="showCostDetail(month)"
                >
                  <span
                    aria-hidden="true"
                    class="bar-segment procurement"
                    :style="{ height: getBarHeight(month.procurement) + '%' }"
                    :title="`${t('finance.monthlyCostFlow.procurement')}: ${formatCurrency(month.procurement)}`"
                  ></span>
                  <span
                    aria-hidden="true"
                    class="bar-segment operational"
                    :style="{ height: getBarHeight(month.operational) + '%' }"
                    :title="`${t('finance.monthlyCostFlow.operational')}: ${formatCurrency(month.operational)}`"
                  ></span>
                  <span
                    aria-hidden="true"
                    class="bar-segment labor"
                    :style="{ height: getBarHeight(month.labor) + '%' }"
                    :title="`${t('finance.monthlyCostFlow.labor')}: ${formatCurrency(month.labor)}`"
                  ></span>
                  <span
                    aria-hidden="true"
                    class="bar-segment overhead"
                    :style="{ height: getBarHeight(month.overhead) + '%' }"
                    :title="`${t('finance.monthlyCostFlow.overhead')}: ${formatCurrency(month.overhead)}`"
                  ></span>
                </button>
                <span class="bar-label">{{ translateMonth(month.month) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="two-column-grid">
        <!-- Category Spending Breakdown -->
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">
              {{ t("finance.categorySpending.title") }}
            </h3>
          </div>
          <div class="category-list">
            <div
              v-for="category in categorySpending"
              :key="category.category"
              class="category-item"
            >
              <div class="category-info">
                <div class="category-name">
                  {{ translateCategory(category.category) }}
                </div>
                <div class="category-amount">
                  {{ formatCurrency(category.amount) }}
                </div>
              </div>
              <div class="category-bar-container">
                <div
                  class="category-bar"
                  :style="{ width: category.percentage + '%' }"
                ></div>
              </div>
              <div class="category-meta">
                <span class="percentage"
                  >{{ category.percentage }}%
                  {{ t("finance.categorySpending.ofTotal") }}</span
                >
                <span
                  class="change"
                  :class="{
                    positive: category.change > 0,
                    negative: category.change < 0,
                  }"
                >
                  {{ category.change > 0 ? "+" : "" }}{{ category.change }}%
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Recent Transactions -->
        <div class="card transactions-card">
          <div class="card-header">
            <h3 class="card-title">{{ t("finance.transactions.title") }}</h3>
          </div>
          <div class="transactions-table-container">
            <table class="transactions-table">
              <thead>
                <tr>
                  <th>{{ t("finance.transactions.id") }}</th>
                  <th>{{ t("finance.transactions.description") }}</th>
                  <th>{{ t("finance.transactions.vendor") }}</th>
                  <th>{{ t("finance.transactions.date") }}</th>
                  <th class="text-right">
                    {{ t("finance.transactions.amount") }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="transaction in recentTransactions"
                  :key="transaction.id"
                  class="clickable-row"
                  @click="handleTransactionClick(transaction)"
                >
                  <td class="transaction-id">
                    {{ transaction.id.toString().padStart(3, "0") }}
                  </td>
                  <td class="transaction-description">
                    <button
                      type="button"
                      class="row-link"
                      @click.stop="handleTransactionClick(transaction)"
                    >
                      {{ transaction.description }}
                    </button>
                  </td>
                  <td class="transaction-vendor">{{ transaction.vendor }}</td>
                  <td class="transaction-date">
                    {{ formatDate(transaction.date, { style: "numeric" }) }}
                  </td>
                  <td class="transaction-amount text-right">
                    {{ formatCurrency(transaction.amount) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>

    <CostDetailModal
      :is-open="showCostModal"
      :cost-data="selectedCostData"
      @close="showCostModal = false"
    />
  </div>
</template>

<script>
import { ref, onMounted, watch, computed } from "vue";
import { api } from "../api";
import LoadError from "../components/LoadError.vue";
import { useLatestRequest } from "../composables/useLatestRequest";
import { useFilters } from "../composables/useFilters";
import { useI18n } from "../composables/useI18n";
import { formatDate } from "../utils/date";
import {
  formatCurrency as formatCurrencyUtil,
  convertAmount,
} from "../utils/currency";
import CostDetailModal from "../components/CostDetailModal.vue";

export default {
  name: "Spending",
  components: {
    LoadError,
    CostDetailModal,
  },
  setup() {
    const { t, currentCurrency } = useI18n();
    const loading = ref(true);
    const error = ref(null);
    // True once a load has succeeded; later reloads keep the content visible
    const loaded = ref(false);
    const latest = useLatestRequest();
    const allMonthlySpending = ref([]);
    const allCategorySpending = ref([]);
    const allTransactions = ref([]);
    const summaryData = ref({});
    const allOrders = ref([]);

    // Modal state
    const showCostModal = ref(false);
    const selectedCostData = ref(null);

    // Use shared filters
    const { selectedPeriod, getCurrentFilters } = useFilters();

    // Monthly spending chart always shows all months (not filtered)
    const monthlySpending = computed(() => {
      return allMonthlySpending.value;
    });

    // Filtered monthly spending for summary calculations only
    const filteredMonthlySpending = computed(() => {
      if (selectedPeriod.value === "all") {
        return allMonthlySpending.value;
      }

      // Extract month name from YYYY-MM format
      const monthMap = {
        "01": "Jan",
        "02": "Feb",
        "03": "Mar",
        "04": "Apr",
        "05": "May",
        "06": "Jun",
        "07": "Jul",
        "08": "Aug",
        "09": "Sep",
        10: "Oct",
        11: "Nov",
        12: "Dec",
      };
      const selectedMonth = monthMap[selectedPeriod.value.split("-")[1]];
      return allMonthlySpending.value.filter((m) => m.month === selectedMonth);
    });

    // "YYYY-MM" for a date value, or null when it is missing/invalid.
    // new Date(x).toISOString() throws a RangeError on invalid dates, which
    // blanked the page; records without a usable date are skipped instead.
    // ISO-style strings are sliced directly (as the backend does) so a
    // date-only value is not shifted by timezone conversion.
    const toMonthKey = (value) => {
      if (typeof value === "string" && /^\d{4}-\d{2}/.test(value)) {
        return value.slice(0, 7);
      }
      if (!value) return null;
      const date = new Date(value);
      return isNaN(date.getTime()) ? null : date.toISOString().slice(0, 7);
    };

    const categorySpending = computed(() => {
      return allCategorySpending.value;
    });

    const recentTransactions = computed(() => {
      if (selectedPeriod.value === "all") {
        return allTransactions.value;
      }
      // Filter transactions by selected month
      return allTransactions.value.filter(
        (tx) => toMonthKey(tx.date) === selectedPeriod.value,
      );
    });

    const summary = computed(() => {
      // Recalculate summary based on filteredMonthlySpending (not the chart data)
      if (filteredMonthlySpending.value.length === 0) {
        return summaryData.value;
      }

      const totals = filteredMonthlySpending.value.reduce(
        (acc, month) => ({
          procurement: acc.procurement + month.procurement,
          operational: acc.operational + month.operational,
          labor: acc.labor + month.labor,
          overhead: acc.overhead + month.overhead,
        }),
        { procurement: 0, operational: 0, labor: 0, overhead: 0 },
      );

      return {
        total_procurement_cost: totals.procurement,
        total_operational_cost: totals.operational,
        total_labor_cost: totals.labor,
        total_overhead: totals.overhead,
        procurement_change: summaryData.value.procurement_change || 0,
        operational_change: summaryData.value.operational_change || 0,
        labor_change: summaryData.value.labor_change || 0,
        overhead_change: summaryData.value.overhead_change || 0,
      };
    });

    // Filtered orders based on selected period
    const filteredOrders = computed(() => {
      if (selectedPeriod.value === "all") {
        return allOrders.value;
      }

      // Filter orders by selected month
      return allOrders.value.filter(
        (order) => toMonthKey(order.order_date) === selectedPeriod.value,
      );
    });

    // Revenue metrics from filtered orders
    const revenueMetrics = computed(() => {
      const totalRevenue = filteredOrders.value.reduce(
        (sum, order) => sum + (order.total_value || 0),
        0,
      );
      const orderCount = filteredOrders.value.length;
      const avgOrderValue = orderCount > 0 ? totalRevenue / orderCount : 0;

      return {
        totalRevenue,
        orderCount,
        avgOrderValue,
        revenueGrowth: 15.3, // Placeholder - could calculate from historical data
      };
    });

    // Total costs from summary
    const totalCosts = computed(() => {
      return (
        summary.value.total_procurement_cost +
        summary.value.total_operational_cost +
        summary.value.total_labor_cost +
        summary.value.total_overhead
      );
    });

    // Net profit
    const netProfit = computed(() => {
      return revenueMetrics.value.totalRevenue - totalCosts.value;
    });

    // Profit margin percentage
    const profitMargin = computed(() => {
      if (revenueMetrics.value.totalRevenue === 0) return 0;
      return (
        (netProfit.value / revenueMetrics.value.totalRevenue) *
        100
      ).toFixed(1);
    });

    // Monthly revenue data for chart
    const monthlyRevenue = computed(() => {
      const monthNames = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];

      // Initialize all months
      const revenueByMonth = monthNames.map((month) => ({
        month,
        revenue: 0,
        costs: 0,
      }));

      // Calculate revenue from orders
      allOrders.value.forEach((order) => {
        const orderDate = new Date(order.order_date);
        const monthIndex = orderDate.getMonth();
        if (monthIndex >= 0 && monthIndex < 12) {
          revenueByMonth[monthIndex].revenue += order.total_value || 0;
        }
      });

      // Add costs from spending data
      allMonthlySpending.value.forEach((spending) => {
        const monthIndex = monthNames.indexOf(spending.month);
        if (monthIndex >= 0) {
          revenueByMonth[monthIndex].costs =
            spending.procurement +
            spending.operational +
            spending.labor +
            spending.overhead;
        }
      });

      return revenueByMonth;
    });

    // Max value for chart scaling
    const maxRevenueValue = computed(() => {
      const maxRevenue = Math.max(
        ...monthlyRevenue.value.map((m) => m.revenue),
      );
      const maxCost = Math.max(...monthlyRevenue.value.map((m) => m.costs));
      const max = Math.max(maxRevenue, maxCost);
      return Math.ceil(max / 1000); // Return in K
    });

    const loadData = async () => {
      const isLatest = latest.next();
      try {
        loading.value = true;
        error.value = null;
        const [
          summaryRes,
          monthlyRes,
          categoryRes,
          transactionsRes,
          ordersRes,
        ] = await Promise.all([
          api.getSpendingSummary(),
          api.getMonthlySpending(),
          api.getCategorySpending(),
          api.getTransactions(),
          api.getOrders(),
        ]);

        if (!isLatest()) return;
        summaryData.value = summaryRes;
        allMonthlySpending.value = monthlyRes;
        allCategorySpending.value = categoryRes;
        allTransactions.value = transactionsRes;
        allOrders.value = ordersRes;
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

    // Watch for period filter changes
    watch([selectedPeriod], () => {
      // Data will automatically update via computed properties
    });

    const formatCurrency = (value) => {
      return formatCurrencyUtil(value, currentCurrency.value);
    };

    // Axis label for a value in thousands of USD: convert first, then abbreviate to K
    const formatAxisK = (valueK) => {
      const converted = convertAmount(valueK * 1000, currentCurrency.value);
      const symbol = formatCurrencyUtil(0, currentCurrency.value).replace(
        "0",
        "",
      );
      return `${symbol}${Math.round(converted / 1000).toLocaleString()}K`;
    };

    const getBarHeight = (value) => {
      const maxValue = 25000;
      return (value / maxValue) * 100;
    };

    const getRevenueBarHeight = (value) => {
      const maxValue = maxRevenueValue.value * 1000;
      return (value / maxValue) * 100;
    };

    const translateMonth = (month) => {
      const monthMap = {
        Jan: t("months.jan"),
        Feb: t("months.feb"),
        Mar: t("months.mar"),
        Apr: t("months.apr"),
        May: t("months.may"),
        Jun: t("months.jun"),
        Jul: t("months.jul"),
        Aug: t("months.aug"),
        Sep: t("months.sep"),
        Oct: t("months.oct"),
        Nov: t("months.nov"),
        Dec: t("months.dec"),
      };
      return monthMap[month] || month;
    };

    const translateCategory = (category) => {
      // First try spending categories
      const spendingCategoryMap = {
        "Raw Materials": t("spendingCategories.rawMaterials"),
        Components: t("spendingCategories.components"),
        Equipment: t("spendingCategories.equipment"),
        Consumables: t("spendingCategories.consumables"),
      };

      // Then try product categories
      const productCategoryMap = {
        "Circuit Boards": t("categories.circuitBoards"),
        Sensors: t("categories.sensors"),
        Actuators: t("categories.actuators"),
        Controllers: t("categories.controllers"),
        "Power Supplies": t("categories.powerSupplies"),
      };

      return (
        spendingCategoryMap[category] ||
        productCategoryMap[category] ||
        category
      );
    };

    const handleTransactionClick = (transaction) => {
      console.log("Transaction clicked:", transaction);
      alert(
        `${t("finance.transactions.details")}:\n\n${t("finance.transactions.id")}: ${transaction.id}\n${t("finance.transactions.description")}: ${transaction.description}\n${t("finance.transactions.vendor")}: ${transaction.vendor}\n${t("finance.transactions.date")}: ${formatDate(transaction.date, { style: "numeric" })}\n${t("finance.transactions.amount")}: ${formatCurrency(transaction.amount)}`,
      );
    };

    const getMonthTotal = (m) =>
      m.procurement + m.operational + m.labor + m.overhead;

    const showCostDetail = (monthData) => {
      selectedCostData.value = monthData;
      showCostModal.value = true;
    };

    onMounted(loadData);

    return {
      getMonthTotal,
      loadData,
      t,
      loading,
      error,
      loaded,
      summary,
      monthlySpending,
      categorySpending,
      recentTransactions,
      revenueMetrics,
      totalCosts,
      netProfit,
      profitMargin,
      monthlyRevenue,
      maxRevenueValue,
      formatCurrency,
      formatAxisK,
      getBarHeight,
      getRevenueBarHeight,
      formatDate,
      translateMonth,
      translateCategory,
      handleTransactionClick,
      showCostModal,
      selectedCostData,
      showCostDetail,
      Math,
    };
  },
};
</script>

<style scoped>
.stat-change {
  margin-top: 0.75rem;
  font-size: 0.875rem;
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.stat-change.positive {
  color: var(--color-success-strong);
}

.stat-change.negative {
  color: var(--color-danger-strong);
}

.change-icon {
  font-weight: 700;
  font-size: 1rem;
}

.chart-card {
  margin-bottom: 1.75rem;
}

.chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.5rem;
  font-size: 0.875rem;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--color-text-muted);
}

.legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 3px;
}

.legend-dot.procurement {
  background: #3b82f6;
}
.legend-dot.operational {
  background: #8b5cf6;
}
.legend-dot.labor {
  background: #10b981;
}
.legend-dot.overhead {
  background: #f59e0b;
}
.legend-dot.revenue-color {
  background: var(--color-chart-primary);
}
.legend-dot.cost-color {
  background: #ef4444;
}

.stats-grid-finance {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 1.5rem;
  margin-bottom: 2rem;
}

.revenue-card {
  border-left: 4px solid var(--color-chart-primary);
}

.cost-card {
  border-left: 4px solid #ef4444;
}

.profit-card {
  border-left: 4px solid #3b82f6;
}

.stat-meta {
  margin-top: 0.5rem;
  font-size: 0.813rem;
  color: var(--color-text-muted);
}

.bar-group-revenue {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1 1 0;
  min-width: 0;
  height: 100%;
}

.revenue-bars {
  width: 100%;
  min-width: 0;
  max-width: 80px;
  display: flex;
  gap: 6px;
  justify-content: center;
  align-items: flex-end;
  height: 100%;
  padding-bottom: 2rem;
}

.revenue-bar,
.cost-bar {
  width: 50%;
  max-width: 30px;
  border-radius: 6px 6px 0 0;
  transition: all 0.3s ease;
  cursor: pointer;
  min-height: 4px;
}

.revenue-bar {
  background: var(--color-chart-primary);
}

.cost-bar {
  background: #ef4444;
}

.revenue-bar:hover,
.cost-bar:hover {
  opacity: 0.8;
  transform: scaleY(1.05);
}

/* Visually hidden but available to assistive technology */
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

.chart-container {
  padding: 1.5rem 0;
}

.bar-chart {
  display: flex;
  gap: 1.5rem;
  height: 350px;
}

@media (max-width: 600px) {
  .bar-chart {
    gap: 0.5rem;
  }

  .revenue-bars {
    gap: 2px;
  }
}

.y-axis {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding-right: 1rem;
  font-size: 0.75rem;
  color: var(--color-text-muted);
  border-right: 1px solid var(--color-border);
}

.chart-area {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  gap: 0.5rem;
}

.bar-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1 1 0;
  min-width: 0;
  height: 100%;
}

.stacked-bar {
  width: 100%;
  max-width: 60px;
  display: flex;
  flex-direction: column-reverse;
  align-items: stretch;
  height: 100%;
  padding: 0 0 2rem;
  cursor: pointer;
  transition: opacity 0.2s ease;
  /* Reset native button styles; it stays a flex column of segments */
  border: 0;
  background: none;
  font: inherit;
}

.stacked-bar:focus-visible {
  outline: 2px solid var(--color-text-strong);
  outline-offset: 2px;
}

.stacked-bar:hover {
  opacity: 0.85;
}

.bar-segment {
  width: 100%;
  transition: all 0.3s ease;
  cursor: pointer;
  display: block;
}

.bar-segment:first-child {
  border-radius: 0 0 6px 6px;
}

.bar-segment:last-child {
  border-radius: 6px 6px 0 0;
}

.bar-segment.procurement {
  background: #3b82f6;
}
.bar-segment.operational {
  background: #8b5cf6;
}
.bar-segment.labor {
  background: #10b981;
}
.bar-segment.overhead {
  background: #f59e0b;
}

.bar-segment:hover {
  opacity: 0.8;
}

.bar-label {
  margin-top: 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-text-muted);
}

.two-column-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 450px), 1fr));
  gap: 1.75rem;
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.category-item {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.category-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.category-name {
  font-weight: 600;
  color: var(--color-text-strong);
}

.category-amount {
  font-weight: 700;
  color: var(--color-accent);
  font-size: 1.125rem;
}

.category-bar-container {
  width: 100%;
  height: 8px;
  background: var(--color-surface-hover);
  border-radius: 4px;
  overflow: hidden;
}

.category-bar {
  height: 100%;
  background: linear-gradient(90deg, #3b82f6 0%, #2563eb 100%);
  border-radius: 4px;
  transition: width 0.6s ease;
}

.category-meta {
  display: flex;
  justify-content: space-between;
  font-size: 0.813rem;
}

.percentage {
  color: var(--color-text-muted);
}

.change {
  font-weight: 600;
}

.change.positive {
  color: var(--color-success-strong);
}

.change.negative {
  color: var(--color-danger-strong);
}

.transactions-card {
  display: flex;
  flex-direction: column;
}

.transactions-table-container {
  overflow-y: auto;
  max-height: 400px;
}

.transactions-table {
  width: 100%;
  border-collapse: collapse;
}

.transactions-table thead {
  position: sticky;
  top: 0;
  background: var(--color-surface-muted);
  z-index: 1;
}

.transactions-table th {
  text-align: left;
  padding: 0.625rem 0.75rem;
  font-weight: 600;
  color: var(--color-text-secondary);
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  border-bottom: 1px solid var(--color-border);
}

.transactions-table th.text-right {
  text-align: right;
}

.transactions-table td {
  padding: 0.75rem 0.75rem;
  border-bottom: 1px solid var(--color-border-subtle);
  font-size: 0.875rem;
}

.transactions-table tbody tr {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.transactions-table tbody tr:hover {
  background: var(--color-surface-muted);
}

.transactions-table tbody tr.clickable-row:hover {
  background: var(--color-accent-soft);
}

.transaction-id {
  color: var(--color-text-muted);
  font-weight: 500;
  font-family: "Monaco", "Courier New", monospace;
  font-size: 0.813rem;
}

.transaction-description {
  color: var(--color-text-strong);
  font-weight: 500;
}

.transaction-vendor {
  color: var(--color-text-muted);
}

.transaction-date {
  color: var(--color-text-muted);
  font-size: 0.813rem;
}

.transaction-amount {
  font-weight: 700;
  color: var(--color-text-strong);
}

.text-right {
  text-align: right;
}

.is-busy {
  opacity: 0.6;
  transition: opacity 0.15s ease;
}

/* Real button inside a clickable row: looks like the text it replaces */
.row-link {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-align: inherit;
  cursor: pointer;
}

.row-link:focus-visible {
  outline: 2px solid var(--color-text-strong);
  outline-offset: 2px;
  border-radius: 2px;
}
</style>
