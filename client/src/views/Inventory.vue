<template>
  <div class="inventory">
    <div class="page-header">
      <h2>{{ t("inventory.title") }}</h2>
      <p>{{ t("inventory.description") }}</p>
    </div>

    <LoadError v-if="error" @retry="loadInventory" />
    <div v-else-if="loading && !loaded" class="loading">
      {{ t("common.loading") }}
    </div>
    <!-- On reloads keep the content mounted (scroll position, charts) and only dim it -->
    <div v-else :class="{ 'is-busy': loading }" :aria-busy="loading">
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">
            {{ t("inventory.stockLevels") }} ({{ filteredItems.length }}
            {{ t("inventory.skus") }})
          </h3>
          <div class="header-actions">
            <div class="search-box">
              <svg
                class="search-icon"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fill-rule="evenodd"
                  d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                  clip-rule="evenodd"
                />
              </svg>
              <input
                v-model="searchQuery"
                type="text"
                :placeholder="t('inventory.searchPlaceholder')"
                :aria-label="t('inventory.searchLabel')"
                class="search-input"
              />
              <button
                v-if="searchQuery"
                @click="searchQuery = ''"
                class="clear-search"
                :title="t('inventory.clearSearch')"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fill-rule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clip-rule="evenodd"
                  />
                </svg>
              </button>
            </div>
            <button
              type="button"
              class="export-btn"
              :title="t('inventory.exportCsvTitle')"
              :disabled="filteredItems.length === 0"
              @click="exportCsv"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fill-rule="evenodd"
                  d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"
                  clip-rule="evenodd"
                />
              </svg>
              {{ t("inventory.exportCsv") }}
            </button>
          </div>
        </div>
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th>{{ t("inventory.table.sku") }}</th>
                <th>{{ t("inventory.table.itemName") }}</th>
                <th>{{ t("inventory.table.category") }}</th>
                <th>{{ t("inventory.table.quantityOnHand") }}</th>
                <th>{{ t("inventory.table.reorderPoint") }}</th>
                <th>{{ t("inventory.table.unitCost") }}</th>
                <th>{{ t("inventory.table.totalValue") }}</th>
                <th>{{ t("inventory.table.location") }}</th>
                <th>{{ t("inventory.table.status") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in filteredItems"
                :key="item.id"
                class="clickable-row"
                @click="showItemDetail(item)"
              >
                <td>
                  <button
                    type="button"
                    class="row-link"
                    @click.stop="showItemDetail(item)"
                  >
                    <strong>{{ item.sku }}</strong>
                  </button>
                </td>
                <td>{{ translateProductName(item.name) }}</td>
                <td>{{ translateCategory(item.category) }}</td>
                <td>
                  <strong>{{ item.quantity_on_hand }}</strong>
                </td>
                <td>{{ item.reorder_point }}</td>
                <td>
                  {{
                    formatCurrencyWithDecimals(
                      item.unit_cost,
                      currentCurrency,
                      2,
                    )
                  }}
                </td>
                <td>
                  <strong>{{
                    formatCurrencyWithDecimals(
                      item.quantity_on_hand * item.unit_cost,
                      currentCurrency,
                      2,
                    )
                  }}</strong>
                </td>
                <td>{{ translateWarehouse(item.location) }}</td>
                <td>
                  <span :class="['badge', getStockStatusClass(item)]">
                    {{ getStockStatus(item) }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <InventoryDetailModal
      :is-open="showItemModal"
      :inventory-item="selectedItem"
      @close="showItemModal = false"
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
import { formatCurrencyWithDecimals, convertAmount } from "../utils/currency";
import { toCsv, downloadCsv } from "../utils/csv";
import InventoryDetailModal from "../components/InventoryDetailModal.vue";

export default {
  name: "Inventory",
  components: {
    LoadError,
    InventoryDetailModal,
  },
  setup() {
    const { t, currentCurrency, translateProductName, translateWarehouse } =
      useI18n();

    const loading = ref(true);
    const error = ref(null);
    // True once a load has succeeded; later reloads keep the content visible
    const loaded = ref(false);
    const latest = useLatestRequest();
    const items = ref([]);
    const searchQuery = ref("");

    // Modal state
    const showItemModal = ref(false);
    const selectedItem = ref(null);

    // Use shared filters
    const { selectedLocation, selectedCategory, getCurrentFilters } =
      useFilters();

    // Stock status order for sorting (using status keys)
    const STATUS_ORDER = { lowStock: 0, adequate: 1, inStock: 2 };

    // Get stock status key (for sorting and translation)
    const getStockStatusKey = (item) => {
      if (item.quantity_on_hand <= item.reorder_point) {
        return "lowStock";
      } else if (item.quantity_on_hand <= item.reorder_point * 1.5) {
        return "adequate";
      } else {
        return "inStock";
      }
    };

    // Computed property to filter items by search query and sort by stock status
    const filteredItems = computed(() => {
      let filtered = items.value;

      // Apply search filter if query exists
      if (searchQuery.value.trim()) {
        const query = searchQuery.value.toLowerCase().trim();
        filtered = filtered.filter((item) =>
          item.name.toLowerCase().includes(query),
        );
      }

      // Sort by stock status: Low Stock first, then Adequate, then In Stock
      // Always create a copy to avoid mutating the original array
      return filtered.slice().sort((a, b) => {
        const statusA = getStockStatusKey(a);
        const statusB = getStockStatusKey(b);
        return STATUS_ORDER[statusA] - STATUS_ORDER[statusB];
      });
    });

    const loadInventory = async () => {
      const isLatest = latest.next();
      try {
        loading.value = true;
        error.value = null;
        const filters = getCurrentFilters();
        // Inventory doesn't support month/status filters, only warehouse and category
        const result = await api.getInventory({
          warehouse: filters.warehouse,
          category: filters.category,
        });
        if (!isLatest()) return;
        items.value = result;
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

    // Watch for filter changes and reload data
    watch([selectedLocation, selectedCategory], () => {
      loadInventory();
    });

    const getStockStatus = (item) => {
      const key = getStockStatusKey(item);
      return t(`status.${key}`);
    };

    const getStockStatusClass = (item) => {
      if (item.quantity_on_hand <= item.reorder_point) {
        return "danger";
      } else if (item.quantity_on_hand <= item.reorder_point * 1.5) {
        return "warning";
      } else {
        return "success";
      }
    };

    const translateCategory = (category) => {
      const categoryMap = {
        "Circuit Boards": t("categories.circuitBoards"),
        Sensors: t("categories.sensors"),
        Actuators: t("categories.actuators"),
        Controllers: t("categories.controllers"),
        "Power Supplies": t("categories.powerSupplies"),
      };
      return categoryMap[category] || category;
    };

    // Export exactly the rows shown in the table (filters, search, sort applied).
    // Money columns are exported as numbers (not "$1,234.00" strings) so they stay
    // usable in spreadsheets; the currency code goes in the header instead.
    const exportCsv = () => {
      if (filteredItems.value.length === 0) return;
      const currency = currentCurrency.value;
      const toMoney = (value) => {
        const converted = convertAmount(value, currency);
        // JPY is already rounded by convertAmount; round USD to cents.
        return currency === "JPY"
          ? converted
          : Math.round(converted * 100) / 100;
      };
      const headers = [
        t("inventory.table.sku"),
        t("inventory.table.itemName"),
        t("inventory.table.category"),
        t("inventory.table.quantityOnHand"),
        t("inventory.table.reorderPoint"),
        `${t("inventory.table.unitCost")} (${currency})`,
        `${t("inventory.table.totalValue")} (${currency})`,
        t("inventory.table.location"),
        t("inventory.table.status"),
      ];
      const rows = filteredItems.value.map((item) => [
        item.sku,
        translateProductName(item.name),
        translateCategory(item.category),
        item.quantity_on_hand,
        item.reorder_point,
        toMoney(item.unit_cost),
        // Total is computed before conversion to avoid compounding rounding.
        toMoney(item.quantity_on_hand * item.unit_cost),
        translateWarehouse(item.location),
        getStockStatus(item),
      ]);
      // Local date (not toISOString, which is UTC and can be off by a day).
      const d = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      downloadCsv(toCsv(headers, rows), `inventory-${stamp}.csv`);
    };

    const showItemDetail = (item) => {
      selectedItem.value = item;
      showItemModal.value = true;
    };

    onMounted(loadInventory);

    return {
      loadInventory,
      t,
      loading,
      error,
      loaded,
      items,
      searchQuery,
      filteredItems,
      getStockStatus,
      getStockStatusClass,
      translateCategory,
      showItemModal,
      selectedItem,
      showItemDetail,
      exportCsv,
      currentCurrency,
      formatCurrencyWithDecimals,
      translateProductName,
      translateWarehouse,
    };
  },
};
</script>

<style scoped>
.page-header {
  margin-bottom: 1.5rem;
}

.page-header h2 {
  margin-bottom: 0.25rem;
}

.page-header p {
  color: var(--color-text-muted);
  font-size: 0.875rem;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1.5rem;
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid var(--color-border);
}

.card-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-text-strong);
  margin: 0;
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

.export-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.875rem;
  border: 1px solid var(--color-border-strong);
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-text-strong);
  font-size: 0.875rem;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
}

.export-btn svg {
  width: 16px;
  height: 16px;
  color: var(--color-text-muted);
}

.export-btn:hover:not(:disabled) {
  background: var(--color-surface-muted);
  border-color: var(--color-text-muted);
}

.export-btn:focus-visible {
  outline: 2px solid #3b82f6;
  outline-offset: 2px;
}

.export-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.search-box {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1 1 300px;
  min-width: 0;
}

.search-icon {
  position: absolute;
  left: 0.75rem;
  width: 18px;
  height: 18px;
  color: var(--color-text-subtle);
  pointer-events: none;
}

.search-input {
  width: 100%;
  padding: 0.5rem 2.5rem 0.5rem 2.5rem;
  border: 1px solid var(--color-border-strong);
  border-radius: 8px;
  font-size: 0.875rem;
  color: var(--color-text-strong);
  background: var(--color-surface-muted);
  transition: all 0.2s;
}

.search-input:focus {
  border-color: var(--color-accent);
  background: var(--color-surface);
}

/* Visible keyboard focus ring (the old rule removed the outline entirely) */
.search-input:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}

.search-input::placeholder {
  color: var(--color-text-muted);
}

.clear-search {
  position: absolute;
  right: 0.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.25rem;
  background: transparent;
  border: none;
  border-radius: 4px;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: all 0.2s;
}

.clear-search:hover {
  background: var(--color-border);
  color: var(--color-text-muted);
}

.clear-search svg {
  width: 18px;
  height: 18px;
}

.loading,
.error {
  padding: 2rem;
  text-align: center;
  color: var(--color-text-muted);
}

.error {
  color: #ef4444;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.clickable-row:hover {
  background: var(--color-accent-soft) !important;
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
