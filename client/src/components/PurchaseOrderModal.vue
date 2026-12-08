<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="isOpen && backlogItem" class="modal-overlay" @click="close">
        <div class="modal-container" @click.stop>
          <div class="modal-header">
            <h3 class="modal-title">
              {{
                mode === "view"
                  ? t("purchaseOrder.viewTitle")
                  : t("purchaseOrder.createTitle")
              }}
            </h3>
            <button class="close-button" @click="close">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path
                  d="M15 5L5 15M5 5L15 15"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                />
              </svg>
            </button>
          </div>

          <div class="modal-body">
            <div class="item-summary">
              <h4 class="item-name">
                {{ translateProductName(backlogItem.item_name) }}
              </h4>
              <div class="item-sku">
                {{ t("purchaseOrder.sku") }}: {{ backlogItem.item_sku }}
              </div>
              <div class="info-grid">
                <div class="info-item">
                  <div class="info-label">{{ t("purchaseOrder.order") }}</div>
                  <div class="info-value mono">{{ backlogItem.order_id }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">{{ t("purchaseOrder.needed") }}</div>
                  <div class="info-value">
                    {{ backlogItem.quantity_needed }}
                    {{ t("purchaseOrder.units") }}
                  </div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    {{ t("purchaseOrder.available") }}
                  </div>
                  <div class="info-value">
                    {{ backlogItem.quantity_available }}
                    {{ t("purchaseOrder.units") }}
                  </div>
                </div>
              </div>
            </div>

            <!-- View mode -->
            <template v-if="mode === 'view'">
              <div v-if="loading" class="state-message">
                {{ t("purchaseOrder.loading") }}
              </div>
              <div v-else-if="error" class="error-message">{{ error }}</div>
              <div v-else-if="purchaseOrder" class="info-grid">
                <div class="info-item">
                  <div class="info-label">
                    {{ t("purchaseOrder.poNumber") }}
                  </div>
                  <div class="info-value mono">{{ purchaseOrder.id }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">{{ t("purchaseOrder.status") }}</div>
                  <div class="info-value">
                    <span class="badge" :class="statusClass">{{
                      purchaseOrder.status
                    }}</span>
                  </div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    {{ t("purchaseOrder.supplier") }}
                  </div>
                  <div class="info-value">
                    {{ purchaseOrder.supplier_name }}
                  </div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    {{ t("purchaseOrder.quantity") }}
                  </div>
                  <div class="info-value">
                    {{ purchaseOrder.quantity }} {{ t("purchaseOrder.units") }}
                  </div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    {{ t("purchaseOrder.unitCost") }}
                  </div>
                  <div class="info-value">
                    {{ formatMoney(purchaseOrder.unit_cost) }}
                  </div>
                </div>
                <div class="info-item">
                  <div class="info-label">{{ t("purchaseOrder.total") }}</div>
                  <div class="info-value">
                    {{
                      formatMoney(
                        purchaseOrder.quantity * purchaseOrder.unit_cost,
                      )
                    }}
                  </div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    {{ t("purchaseOrder.expectedDelivery") }}
                  </div>
                  <div class="info-value">
                    {{ formatDate(purchaseOrder.expected_delivery_date) }}
                  </div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    {{ t("purchaseOrder.createdDate") }}
                  </div>
                  <div class="info-value">
                    {{ formatDate(purchaseOrder.created_date) }}
                  </div>
                </div>
                <div class="info-item full-width">
                  <div class="info-label">{{ t("purchaseOrder.notes") }}</div>
                  <div class="info-value">
                    {{ purchaseOrder.notes || t("purchaseOrder.noNotes") }}
                  </div>
                </div>
              </div>
            </template>

            <!-- Create mode -->
            <form v-else id="po-form" class="po-form" @submit.prevent="submit">
              <div class="form-field full-width">
                <label for="po-supplier">{{
                  t("purchaseOrder.supplier")
                }}</label>
                <input
                  id="po-supplier"
                  v-model="form.supplier_name"
                  type="text"
                  :placeholder="t('purchaseOrder.supplierPlaceholder')"
                  :disabled="submitting"
                />
              </div>
              <div class="form-field">
                <label for="po-quantity">{{
                  t("purchaseOrder.quantity")
                }}</label>
                <input
                  id="po-quantity"
                  v-model.number="form.quantity"
                  type="number"
                  min="1"
                  step="1"
                  :disabled="submitting"
                />
              </div>
              <div class="form-field">
                <label for="po-cost">{{ t("purchaseOrder.unitCost") }}</label>
                <input
                  id="po-cost"
                  v-model.number="form.unit_cost"
                  type="number"
                  min="0"
                  step="0.01"
                  :disabled="submitting"
                />
              </div>
              <div class="form-field">
                <label for="po-date">{{
                  t("purchaseOrder.expectedDelivery")
                }}</label>
                <input
                  id="po-date"
                  v-model="form.expected_delivery_date"
                  type="date"
                  :disabled="submitting"
                />
              </div>
              <div class="form-field">
                <label>{{ t("purchaseOrder.total") }}</label>
                <div class="total-value">{{ formatMoney(total) }}</div>
              </div>
              <div class="form-field full-width">
                <label for="po-notes">{{ t("purchaseOrder.notes") }}</label>
                <textarea
                  id="po-notes"
                  v-model="form.notes"
                  rows="3"
                  :placeholder="t('purchaseOrder.notesPlaceholder')"
                  :disabled="submitting"
                ></textarea>
              </div>
              <div v-if="error" class="error-message full-width">
                {{ error }}
              </div>
            </form>
          </div>

          <div class="modal-footer">
            <button class="btn-secondary" @click="close">
              {{ t("common.close") }}
            </button>
            <button
              v-if="mode !== 'view'"
              type="submit"
              form="po-form"
              class="btn-primary"
              :disabled="!isValid || submitting"
            >
              {{
                submitting
                  ? t("purchaseOrder.submitting")
                  : t("purchaseOrder.submit")
              }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted } from "vue";
import { api } from "../api";
import { useI18n } from "../composables/useI18n";

const { t, translateProductName } = useI18n();

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  backlogItem: {
    type: Object,
    default: null,
  },
  mode: {
    type: String,
    default: "create",
  },
});

const emit = defineEmits(["close", "po-created"]);

const form = reactive({
  supplier_name: "",
  quantity: 1,
  unit_cost: 0,
  expected_delivery_date: "",
  notes: "",
});
const purchaseOrder = ref(null);
const loading = ref(false);
const submitting = ref(false);
const error = ref(null);

// Local-time YYYY-MM-DD, offset by a number of days from today
const dateOffset = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const total = computed(() => {
  const q = Number(form.quantity);
  const c = Number(form.unit_cost);
  return Number.isFinite(q) && Number.isFinite(c) ? q * c : 0;
});

// v-model.number yields "" for an empty input, so check types explicitly
const isValid = computed(() => {
  const q = form.quantity;
  const c = form.unit_cost;
  return (
    form.supplier_name.trim().length > 0 &&
    Number.isInteger(q) &&
    q > 0 &&
    typeof c === "number" &&
    Number.isFinite(c) &&
    c >= 0 &&
    !!form.expected_delivery_date
  );
});

const statusClass = computed(() => {
  const status = (purchaseOrder.value?.status || "").toLowerCase();
  if (["delivered", "received", "completed"].includes(status)) return "success";
  if (["cancelled", "canceled"].includes(status)) return "danger";
  if (["pending", "draft"].includes(status)) return "warning";
  return "info";
});

const formatMoney = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return "N/A";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
};

const formatDate = (dateString) => {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "N/A";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

const errorMessage = (err, fallback) => {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  // FastAPI 422 returns a list of validation errors
  if (Array.isArray(detail)) {
    return detail.map((d) => d.msg).join("; ");
  }
  return fallback;
};

const loadPurchaseOrder = async () => {
  loading.value = true;
  try {
    purchaseOrder.value = await api.getPurchaseOrderByBacklogItem(
      props.backlogItem.id,
    );
  } catch (err) {
    error.value = errorMessage(err, t("purchaseOrder.loadError"));
    console.error("Failed to load purchase order:", err);
  } finally {
    loading.value = false;
  }
};

const resetState = () => {
  error.value = null;
  purchaseOrder.value = null;
  loading.value = false;
  submitting.value = false;
  const item = props.backlogItem;
  form.supplier_name = "";
  form.quantity = item
    ? Math.max(item.quantity_needed - item.quantity_available, 1)
    : 1;
  form.unit_cost = 0;
  form.expected_delivery_date = dateOffset(14);
  form.notes = "";
};

const close = () => {
  emit("close");
};

const submit = async () => {
  if (!isValid.value || submitting.value) return;
  submitting.value = true;
  error.value = null;
  try {
    const payload = {
      backlog_item_id: props.backlogItem.id,
      supplier_name: form.supplier_name.trim(),
      quantity: form.quantity,
      unit_cost: form.unit_cost,
      expected_delivery_date: form.expected_delivery_date,
    };
    const notes = form.notes.trim();
    if (notes) payload.notes = notes;
    const created = await api.createPurchaseOrder(payload);
    emit("po-created", created);
    close();
  } catch (err) {
    // Keep the modal open and show the server's detail message
    error.value = errorMessage(err, t("purchaseOrder.createError"));
    console.error("Failed to create purchase order:", err);
  } finally {
    submitting.value = false;
  }
};

// Reset on every open; fetch the PO when viewing
watch(
  () => props.isOpen,
  (open) => {
    if (!open) return;
    resetState();
    if (props.mode === "view" && props.backlogItem) loadPurchaseOrder();
  },
  { immediate: true },
);

const onKeydown = (e) => {
  if (e.key === "Escape" && props.isOpen) close();
};
onMounted(() => document.addEventListener("keydown", onKeydown));
onUnmounted(() => document.removeEventListener("keydown", onKeydown));
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  padding: 1rem;
}

.modal-container {
  background: white;
  border-radius: 12px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.15);
  max-width: 700px;
  width: 100%;
  max-height: 90vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.5rem;
  border-bottom: 1px solid #e2e8f0;
}

.modal-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: -0.025em;
}

.close-button {
  background: none;
  border: none;
  color: #64748b;
  cursor: pointer;
  padding: 0.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  transition: all 0.15s ease;
}

.close-button:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 2rem;
}

.item-summary {
  padding-bottom: 1.5rem;
  border-bottom: 1px solid #e2e8f0;
  margin-bottom: 1.5rem;
}

.item-name {
  font-size: 1.25rem;
  font-weight: 700;
  color: #0f172a;
  margin: 0 0 0.5rem 0;
}

.item-sku {
  font-size: 0.875rem;
  color: #64748b;
  font-family: "Monaco", "Courier New", monospace;
  margin-bottom: 1rem;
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
  color: #64748b;
}

.info-value {
  font-size: 0.938rem;
  color: #0f172a;
  font-weight: 500;
}

.info-value.mono {
  font-family: "Monaco", "Courier New", monospace;
  color: #2563eb;
}

.full-width {
  grid-column: 1 / -1;
}

.badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  border-radius: 6px;
  font-size: 0.813rem;
  font-weight: 600;
  text-transform: capitalize;
}

.badge.success {
  background: #dcfce7;
  color: #166534;
}

.badge.info {
  background: #dbeafe;
  color: #1e40af;
}

.badge.warning {
  background: #fef3c7;
  color: #92400e;
}

.badge.danger {
  background: #fecaca;
  color: #991b1b;
}

.po-form {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1.25rem;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.form-field label {
  font-size: 0.813rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748b;
}

.form-field input,
.form-field textarea {
  padding: 0.625rem 0.75rem;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 0.938rem;
  color: #0f172a;
  font-family: inherit;
  background: white;
}

.form-field input:focus,
.form-field textarea:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
}

.form-field input:disabled,
.form-field textarea:disabled {
  background: #f1f5f9;
  cursor: not-allowed;
}

.total-value {
  padding: 0.625rem 0;
  font-size: 1.25rem;
  font-weight: 700;
  color: #0f172a;
}

.state-message {
  text-align: center;
  color: #64748b;
  padding: 1.5rem 0;
}

.error-message {
  padding: 0.75rem 1rem;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 8px;
  color: #991b1b;
  font-size: 0.875rem;
}

.modal-footer {
  padding: 1.5rem;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.btn-secondary {
  padding: 0.625rem 1.25rem;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-weight: 500;
  font-size: 0.875rem;
  color: #334155;
  cursor: pointer;
  transition: all 0.15s ease;
  font-family: inherit;
}

.btn-secondary:hover {
  background: #e2e8f0;
  border-color: #cbd5e1;
}

.btn-primary {
  padding: 0.625rem 1.25rem;
  background: #0f172a;
  border: 1px solid #0f172a;
  border-radius: 8px;
  font-weight: 500;
  font-size: 0.875rem;
  color: white;
  cursor: pointer;
  transition: all 0.15s ease;
  font-family: inherit;
}

.btn-primary:hover:not(:disabled) {
  background: #1e293b;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Modal transition animations */
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-active .modal-container,
.modal-leave-active .modal-container {
  transition: transform 0.2s ease;
}

.modal-enter-from .modal-container,
.modal-leave-to .modal-container {
  transform: scale(0.95);
}
</style>
