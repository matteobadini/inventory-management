<template>
  <BaseModal
    :is-open="Boolean(isOpen && product)"
    :title="t('dashboard.productDetail.title')"
    size="lg"
    @close="$emit('close')"
  >
    <div class="product-header">
      <div class="product-icon">
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
          <rect
            x="8"
            y="12"
            width="32"
            height="28"
            rx="2"
            stroke="currentColor"
            stroke-width="2.5"
          />
          <path
            d="M16 8V16M32 8V16M8 20H40"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
          />
        </svg>
      </div>
      <div class="product-title-section">
        <h4 class="product-name">{{ translateProductName(product.name) }}</h4>
        <div class="product-sku">
          {{ t("inventory.detail.skuLabel", { sku: product.sku }) }}
        </div>
      </div>
      <span class="stock-badge" :class="getStockBadgeClass(product.stockLevel)">
        {{ translateStockLevel(product.stockLevel) }}
      </span>
    </div>

    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">{{ t("dashboard.topProducts.category") }}</div>
        <div class="info-value">{{ translateCategory(product.category) }}</div>
      </div>

      <div class="info-item">
        <div class="info-label">{{ t("dashboard.topProducts.warehouse") }}</div>
        <div class="info-value">{{ translateWarehouse(product.warehouse) }}</div>
      </div>

      <div class="info-item">
        <div class="info-label">{{ t("dashboard.topProducts.unitsOrdered") }}</div>
        <div class="info-value">{{ product.unitsOrdered }}</div>
      </div>

      <div class="info-item">
        <div class="info-label">{{ t("orders.totalRevenue") }}</div>
        <div class="info-value">
          {{ currencySymbol }}{{ product.revenue.toLocaleString() }}
        </div>
      </div>

      <div class="info-item">
        <div class="info-label">{{ t("dashboard.productDetail.currentStock") }}</div>
        <div class="info-value">
          {{ t("common.unitsCount", { count: product.quantityOnHand }) }}
        </div>
      </div>

      <div class="info-item">
        <div class="info-label">{{ t("inventory.table.reorderPoint") }}</div>
        <div class="info-value">
          {{ t("common.unitsCount", { count: product.reorderPoint }) }}
        </div>
      </div>

      <div class="info-item">
        <div class="info-label">{{ t("dashboard.productDetail.firstOrderDate") }}</div>
        <div class="info-value">
          {{ formatDate(product.firstOrderDate, { style: "long" }) }}
        </div>
      </div>

      <div class="info-item">
        <div class="info-label">{{ t("dashboard.topProducts.stockStatus") }}</div>
        <div class="info-value">
          <span :class="['badge', getStockBadgeClass(product.stockLevel)]">
            {{ translateStockLevel(product.stockLevel) }}
          </span>
        </div>
      </div>
    </div>

    <template #footer="{ close }">
      <button class="btn-secondary" @click="close">
        {{ t("common.close") }}
      </button>
    </template>
  </BaseModal>
</template>

<script setup>
import BaseModal from "./BaseModal.vue";
import { computed } from "vue";
import { useI18n } from "../composables/useI18n";
import { formatDate } from "../utils/date";

const { t, currentCurrency, translateProductName, translateWarehouse } =
  useI18n();

// Category names come from the API in English; map them to locale keys
const CATEGORY_KEYS = {
  "Circuit Boards": "circuitBoards",
  Sensors: "sensors",
  Actuators: "actuators",
  Controllers: "controllers",
  "Power Supplies": "powerSupplies",
};
const translateCategory = (category) =>
  CATEGORY_KEYS[category] ? t(`categories.${CATEGORY_KEYS[category]}`) : category;

// The raw stock level (English) drives the badge class; only the label is translated
const STOCK_KEYS = {
  "In Stock": "inStock",
  "Low Stock": "lowStock",
};
const translateStockLevel = (level) =>
  STOCK_KEYS[level] ? t(`status.${STOCK_KEYS[level]}`) : level;

const currencySymbol = computed(() => {
  return currentCurrency.value === "JPY" ? "¥" : "$";
});

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  product: {
    type: Object,
    default: null,
  },
});

defineEmits(["close"]);

const getStockBadgeClass = (stockLevel) => {
  if (stockLevel === "In Stock") return "success";
  if (stockLevel === "Low Stock") return "warning";
  if (stockLevel === "Out of Stock") return "danger";
  return "info";
};
</script>

<style scoped>
.product-header {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  padding-bottom: 1.5rem;
  border-bottom: 1px solid var(--color-border);
  margin-bottom: 2rem;
}

.product-icon {
  width: 64px;
  height: 64px;
  background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  flex-shrink: 0;
}

.product-title-section {
  flex: 1;
  min-width: 0;
}

.product-name {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--color-text-strong);
  margin: 0 0 0.5rem 0;
}

.product-sku {
  font-size: 0.875rem;
  color: var(--color-text-muted);
  font-family: "Monaco", "Courier New", monospace;
}

.stock-badge {
  padding: 0.5rem 1rem;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.025em;
  flex-shrink: 0;
}

.stock-badge.success {
  background: var(--color-success-soft);
  color: var(--color-success-text);
}

.stock-badge.warning {
  background: var(--color-warning-soft);
  color: var(--color-warning-text);
}

.stock-badge.danger {
  background: var(--color-danger-soft);
  color: var(--color-danger-text);
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1.5rem;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.info-label {
  font-size: 0.813rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-text-muted);
}

.info-value {
  font-size: 0.938rem;
  color: var(--color-text-strong);
  font-weight: 500;
}
</style>
