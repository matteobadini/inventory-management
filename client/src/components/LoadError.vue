<script setup>
import { useI18n } from "../composables/useI18n";

const { t } = useI18n();
defineEmits(["retry"]);
</script>

<template>
  <div class="load-error" role="alert">
    <p>{{ t("common.loadFailed") }}</p>
    <button type="button" class="retry-button" @click="$emit('retry')">
      {{ t("common.retry") }}
    </button>
  </div>
</template>

<style scoped>
.load-error {
  padding: 2rem;
  text-align: center;
  color: var(--color-danger-strong);
}

.load-error p {
  margin: 0 0 1rem;
}

.retry-button {
  padding: 0.5rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: var(--color-surface);
  color: var(--color-text-strong);
  font-size: 0.875rem;
  cursor: pointer;
}

.retry-button:hover {
  background: var(--color-surface-hover);
}
</style>
