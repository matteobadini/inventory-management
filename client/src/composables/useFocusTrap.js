import { watch, nextTick, onBeforeUnmount } from "vue";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let idCounter = 0;
// Unique id for aria-labelledby
export const nextModalId = (prefix = "modal-title") =>
  `${prefix}-${++idCounter}`;

/**
 * Dialog behaviour shared by modals: Esc closes, focus moves in on open,
 * Tab/Shift+Tab wrap inside the container, focus returns to the opener on close.
 * @param isOpen    ref<boolean>
 * @param container ref<HTMLElement|null> - the dialog element
 * @param onClose   () => void
 */
export function useFocusTrap(isOpen, container, onClose) {
  let opener = null;

  const getFocusable = () => {
    if (!container.value) return [];
    // Skip elements hidden by display:none (no client rects)
    return [...container.value.querySelectorAll(FOCUSABLE)].filter(
      (el) => el.getClientRects().length > 0,
    );
  };

  const onKeydown = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab") return;
    const items = getFocusable();
    if (items.length === 0) {
      e.preventDefault();
      container.value?.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    const inside = container.value?.contains(active);
    if (e.shiftKey && (active === first || !inside)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !inside)) {
      e.preventDefault();
      first.focus();
    }
  };

  const activate = async () => {
    opener = document.activeElement;
    document.addEventListener("keydown", onKeydown, true);
    await nextTick();
    const items = getFocusable();
    (items[0] || container.value)?.focus();
  };

  const deactivate = () => {
    document.removeEventListener("keydown", onKeydown, true);
    // Opener may have been removed from the DOM (e.g. a closed menu item)
    if (opener && opener.isConnected && typeof opener.focus === "function") {
      opener.focus();
    }
    opener = null;
  };

  watch(
    isOpen,
    (open, wasOpen) => {
      if (open) activate();
      else if (wasOpen) deactivate();
    },
    { immediate: true },
  );

  onBeforeUnmount(() => {
    if (isOpen.value) deactivate();
  });
}
