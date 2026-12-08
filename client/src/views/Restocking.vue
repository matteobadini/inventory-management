<template>
  <div class="restocking">
    <div class="page-header">
      <h2>{{ t("restocking.title") }}</h2>
      <p>{{ t("restocking.description") }}</p>
    </div>

    <div class="filters-note">{{ t("restocking.filtersNote") }}</div>

    <div v-if="loading" class="loading">{{ t("common.loading") }}</div>
    <div v-else-if="initError" class="error">{{ initError }}</div>
    <div v-else>
      <div class="card budget-card">
        <div class="budget-header">
          <label for="budget-slider" class="budget-title">{{
            t("restocking.budgetLabel")
          }}</label>
          <span class="budget-value">{{
            formatCurrency(budget, currentCurrency)
          }}</span>
        </div>
        <input
          id="budget-slider"
          v-model.number="budget"
          class="budget-slider"
          type="range"
          min="0"
          :max="sliderMax"
          step="500"
        />
        <div class="budget-range">
          <span
            >{{ t("restocking.min") }}:
            {{ formatCurrency(0, currentCurrency) }}</span
          >
          <span
            >{{ t("restocking.max") }}:
            {{ formatCurrency(sliderMax, currentCurrency) }}</span
          >
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">{{ t("restocking.budget") }}</div>
          <div class="stat-value">
            {{ formatCurrency(budget, currentCurrency) }}
          </div>
        </div>
        <div class="stat-card info">
          <div class="stat-label">{{ t("restocking.recommendedTotal") }}</div>
          <div class="stat-value">
            {{ formatCurrency(totalCost, currentCurrency) }}
          </div>
        </div>
        <div class="stat-card success">
          <div class="stat-label">{{ t("restocking.remaining") }}</div>
          <div class="stat-value">
            {{ formatCurrency(remaining, currentCurrency) }}
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ t("restocking.itemsCount") }}</div>
          <div class="stat-value">{{ items.length }}</div>
        </div>
      </div>

      <div v-if="orderSuccess" class="message success-message">
        <span>{{
          t("restocking.orderSuccess", { orderNumber: orderSuccess })
        }}</span>
        <router-link to="/orders" class="message-link">{{
          t("restocking.viewOrders")
        }}</router-link>
      </div>
      <div v-if="orderError" class="message error-message">
        {{ orderError }}
      </div>
      <div v-if="fetchError" class="message error-message">
        {{ fetchError }}
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">
            {{ t("restocking.title") }} ({{ items.length }})
          </h3>
          <button
            type="button"
            class="primary-button"
            :disabled="items.length === 0 || submitting"
            @click="placeOrder"
          >
            {{
              submitting
                ? t("restocking.submitting")
                : t("restocking.placeOrder")
            }}
          </button>
        </div>
        <div v-if="items.length === 0" class="empty-state">
          {{ t("restocking.emptyState") }}
        </div>
        <div v-else class="table-container">
          <table>
            <thead>
              <tr>
                <th>{{ t("restocking.table.sku") }}</th>
                <th>{{ t("restocking.table.item") }}</th>
                <th>{{ t("restocking.table.trend") }}</th>
                <th class="num">{{ t("restocking.table.quantity") }}</th>
                <th class="num">{{ t("restocking.table.unitCost") }}</th>
                <th class="num">{{ t("restocking.table.lineTotal") }}</th>
                <th class="num">{{ t("restocking.table.leadTime") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in items" :key="item.sku">
                <td>
                  <strong>{{ item.sku }}</strong>
                </td>
                <td>{{ translateProductName(item.name) }}</td>
                <td>
                  <span :class="['badge', item.trend]">{{
                    t(`trends.${item.trend}`)
                  }}</span>
                </td>
                <td class="num">{{ item.quantity.toLocaleString() }}</td>
                <td class="num">
                  {{
                    formatCurrencyWithDecimals(
                      item.unit_cost,
                      currentCurrency,
                      2,
                    )
                  }}
                </td>
                <td class="num">
                  <strong>{{
                    formatCurrencyWithDecimals(
                      item.line_total,
                      currentCurrency,
                      2,
                    )
                  }}</strong>
                </td>
                <td class="num">
                  {{ t("restocking.days", { count: item.lead_time_days }) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, watch, onMounted, onBeforeUnmount } from "vue";
import { api } from "../api";
import { useI18n } from "../composables/useI18n";
import { formatCurrency, formatCurrencyWithDecimals } from "../utils/currency";

const STEP = 500;
const DEBOUNCE_MS = 250;

export default {
  name: "Restocking",
  setup() {
    const { t, currentCurrency, translateProductName } = useI18n();

    const loading = ref(true);
    const initError = ref(null);
    const fetchError = ref(null);
    const sliderMax = ref(STEP);
    const budget = ref(0);
    const items = ref([]);
    const totalCost = ref(0);
    const remaining = ref(0);

    const submitting = ref(false);
    const orderSuccess = ref(null);
    const orderError = ref(null);

    // Monotonic request id so slower, older responses never overwrite newer ones
    let requestId = 0;
    let debounceTimer = null;
    // Suppresses the budget watcher while the initial default is being applied
    let ready = false;

    const applyResponse = (data) => {
      items.value = data.items;
      totalCost.value = data.total_cost;
      remaining.value = data.remaining;
    };

    const loadRecommendations = async () => {
      const id = ++requestId;
      try {
        const data = await api.getRestockRecommendations(budget.value);
        if (id !== requestId) return;
        fetchError.value = null;
        applyResponse(data);
      } catch (err) {
        if (id !== requestId) return;
        fetchError.value = t("restocking.loadFailed", { message: err.message });
      }
    };

    const init = async () => {
      try {
        // budget=0 is only used to learn max_budget (cost of covering every demand gap)
        const data = await api.getRestockRecommendations(0);
        const max = Number(data.max_budget) || 0;
        sliderMax.value = Math.max(STEP, Math.ceil(max / STEP) * STEP);
        budget.value = Math.min(
          sliderMax.value,
          Math.round((max * 0.5) / STEP) * STEP,
        );
        loading.value = false;
        ready = true;
        await loadRecommendations();
      } catch (err) {
        initError.value = t("restocking.loadFailed", { message: err.message });
        loading.value = false;
      }
    };

    watch(budget, () => {
      if (!ready) return;
      orderSuccess.value = null;
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(loadRecommendations, DEBOUNCE_MS);
    });

    const placeOrder = async () => {
      if (items.value.length === 0 || submitting.value) return;
      submitting.value = true;
      orderError.value = null;
      orderSuccess.value = null;
      // Cancel any pending debounced refetch so the order matches the list shown
      clearTimeout(debounceTimer);
      try {
        const payload = items.value.map((i) => ({
          sku: i.sku,
          quantity: i.quantity,
        }));
        const order = await api.placeRestockOrder(payload);
        orderSuccess.value = order.order_number;
        await loadRecommendations();
      } catch (err) {
        const detail = err.response?.data?.detail;
        const message = typeof detail === "string" ? detail : err.message;
        orderError.value = t("restocking.orderFailed", { message });
      } finally {
        submitting.value = false;
      }
    };

    onMounted(init);
    onBeforeUnmount(() => clearTimeout(debounceTimer));

    return {
      t,
      currentCurrency,
      translateProductName,
      formatCurrency,
      formatCurrencyWithDecimals,
      loading,
      initError,
      fetchError,
      sliderMax,
      budget,
      items,
      totalCost,
      remaining,
      submitting,
      orderSuccess,
      orderError,
      placeOrder,
    };
  },
};
</script>

<style scoped>
.filters-note {
  margin-bottom: 1.5rem;
  padding: 0.75rem 1rem;
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  color: var(--color-text-muted);
  font-size: 0.875rem;
}

.budget-card {
  margin-bottom: 1.5rem;
  padding: 1.25rem 1.5rem;
}

.budget-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 0.75rem;
}

.budget-title {
  font-weight: 600;
  color: var(--color-text-strong);
}

.budget-value {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--color-text-strong);
}

.budget-slider {
  width: 100%;
  accent-color: var(--color-text-strong);
}

.budget-range {
  display: flex;
  justify-content: space-between;
  margin-top: 0.5rem;
  font-size: 0.813rem;
  color: var(--color-text-muted);
}

.primary-button {
  padding: 0.5rem 1.25rem;
  /* inverts in dark mode so the button stays high-contrast */
  background: var(--color-text-strong);
  color: var(--color-surface);
  border: none;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
}

.primary-button:hover:not(:disabled) {
  background: var(--color-text);
}

.primary-button:disabled {
  background: var(--color-text-subtle);
  cursor: not-allowed;
}

.num {
  text-align: right;
}

.empty-state {
  padding: 2rem;
  text-align: center;
  color: var(--color-text-muted);
}

.message {
  display: flex;
  gap: 1rem;
  align-items: center;
  margin-bottom: 1.5rem;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  font-size: 0.875rem;
}

.success-message {
  background: var(--color-success-soft);
  color: var(--color-success-text);
}

.error-message {
  background: var(--color-danger-soft);
  color: var(--color-danger-text);
}

.message-link {
  color: inherit;
  font-weight: 600;
  text-decoration: underline;
}
</style>
