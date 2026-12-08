<template>
  <BaseModal
    :is-open="Boolean(isOpen && backlogItem)"
    :title="t('dashboard.backlogDetail.title')"
    size="lg"
    @close="$emit('close')"
  >
    <div class="shortage-header">
      <div class="shortage-icon">
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
          <path
            d="M24 8L24 28M24 34L24 36"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
          />
          <circle
            cx="24"
            cy="24"
            r="18"
            stroke="currentColor"
            stroke-width="3"
          />
        </svg>
      </div>
      <div class="shortage-title-section">
        <h4 class="item-name">
          {{ translateProductName(backlogItem.item_name) }}
        </h4>
        <div class="item-sku">
          {{ t("inventory.detail.skuLabel", { sku: backlogItem.item_sku }) }}
        </div>
      </div>
      <span class="priority-badge" :class="backlogItem.priority">
        {{
          t("dashboard.backlogDetail.priorityBadge", {
            priority: translatePriority(backlogItem.priority),
          })
        }}
      </span>
    </div>

    <div class="shortage-summary">
      <div class="summary-card danger">
        <div class="summary-label">
          {{ t("dashboard.backlogDetail.shortageAmount") }}
        </div>
        <div class="summary-value">
          {{ t("common.unitsCount", { count: shortage }) }}
        </div>
      </div>
      <div class="summary-card warning">
        <div class="summary-label">
          {{ t("dashboard.inventoryShortages.daysDelayed") }}
        </div>
        <div class="summary-value">
          {{ backlogItem.days_delayed }}
          {{ t("dashboard.inventoryShortages.days") }}
        </div>
      </div>
    </div>

    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">{{ t("dashboard.inventoryShortages.orderId") }}</div>
        <div class="info-value order-id">
          {{ backlogItem.order_id }}
        </div>
      </div>

      <div class="info-item">
        <div class="info-label">{{ t("dashboard.backlogDetail.itemSku") }}</div>
        <div class="info-value sku">{{ backlogItem.item_sku }}</div>
      </div>

      <div class="info-item">
        <div class="info-label">
          {{ t("dashboard.inventoryShortages.quantityNeeded") }}
        </div>
        <div class="info-value">
          {{ t("common.unitsCount", { count: backlogItem.quantity_needed }) }}
        </div>
      </div>

      <div class="info-item">
        <div class="info-label">
          {{ t("dashboard.inventoryShortages.quantityAvailable") }}
        </div>
        <div class="info-value">
          {{ t("common.unitsCount", { count: backlogItem.quantity_available }) }}
        </div>
      </div>

      <div class="info-item">
        <div class="info-label">{{ t("dashboard.backlogDetail.expectedDate") }}</div>
        <div class="info-value">
          {{ formatDate(backlogItem.expected_date, { style: "long" }) }}
        </div>
      </div>

      <div class="info-item">
        <div class="info-label">{{ t("inventory.table.status") }}</div>
        <div class="info-value">
          <span class="badge danger">{{ t("status.backordered") }}</span>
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

const { t, translateProductName } = useI18n();

// Priority arrives lowercase (high/medium/low); unknown values are shown as-is
const translatePriority = (priority) => {
  const key = String(priority || "").toLowerCase();
  return ["high", "medium", "low"].includes(key) ? t(`priority.${key}`) : priority;
};

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  backlogItem: {
    type: Object,
    default: null,
  },
});

defineEmits(["close"]);

const shortage = computed(() => {
  if (!props.backlogItem) return 0;
  return (
    props.backlogItem.quantity_needed - props.backlogItem.quantity_available
  );
});
</script>

<style scoped>
.shortage-header {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  padding-bottom: 1.5rem;
  border-bottom: 1px solid var(--color-border);
  margin-bottom: 1.5rem;
}

.shortage-icon {
  width: 64px;
  height: 64px;
  background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  flex-shrink: 0;
}

.shortage-title-section {
  flex: 1;
  min-width: 0;
}

.item-name {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--color-text-strong);
  margin: 0 0 0.5rem 0;
}

.item-sku {
  font-size: 0.875rem;
  color: var(--color-text-muted);
  font-family: "Monaco", "Courier New", monospace;
}

.priority-badge {
  padding: 0.5rem 1rem;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.025em;
  flex-shrink: 0;
}

.priority-badge.high {
  background: var(--color-danger-soft);
  color: var(--color-danger-text);
}

.priority-badge.medium {
  background: var(--color-warning-soft);
  color: var(--color-warning-text);
}

.priority-badge.low {
  background: var(--color-info-soft);
  color: var(--color-info-text);
}

.shortage-summary {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
  margin-bottom: 2rem;
}

.summary-card {
  padding: 1.25rem;
  border-radius: 10px;
  border: 2px solid;
}

.summary-card.danger {
  border-color: var(--color-danger-border-soft);
  background: var(--color-danger-faint);
}

.summary-card.warning {
  border-color: var(--color-warning-border-soft);
  background: var(--color-warning-faint);
}

.summary-label {
  font-size: 0.813rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-text-muted);
  margin-bottom: 0.5rem;
}

.summary-value {
  font-size: 1.875rem;
  font-weight: 700;
  color: var(--color-text-strong);
}

.summary-card.danger .summary-value {
  color: var(--color-danger-strong);
}

.summary-card.warning .summary-value {
  color: var(--color-amber-strong);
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

.info-value.order-id,
.info-value.sku {
  font-family: "Monaco", "Courier New", monospace;
  color: var(--color-accent);
}
</style>
