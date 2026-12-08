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
  color: #ef4444;
}

.load-error p {
  margin: 0 0 1rem;
}

.retry-button {
  padding: 0.5rem 1rem;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  background: white;
  color: #0f172a;
  font-size: 0.875rem;
  cursor: pointer;
}

.retry-button:hover {
  background: #f1f5f9;
}
</style>
