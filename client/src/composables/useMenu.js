import { nextTick, onMounted, onBeforeUnmount } from "vue";

/**
 * Keyboard-accessible dropdown menu behaviour.
 * Closes on Esc (focus back to trigger), click outside, and when focus
 * leaves the whole menu root. Up/Down/Home/End move between items.
 */
export function useMenu(isOpen, rootRef, triggerRef) {
  const items = () =>
    rootRef.value
      ? [...rootRef.value.querySelectorAll('[role^="menuitem"]')]
      : [];

  const close = (returnFocus = false) => {
    isOpen.value = false;
    if (returnFocus) triggerRef.value?.focus();
  };

  const toggle = () => {
    isOpen.value = !isOpen.value;
  };

  // Focus left the menu root entirely (relatedTarget null = clicked non-focusable area;
  // the outside-click listener covers that case, so only act on a real outside target)
  const onFocusOut = (e) => {
    const next = e.relatedTarget;
    if (next && !rootRef.value?.contains(next)) isOpen.value = false;
  };

  const onKeydown = async (e) => {
    if (e.key === "Escape" && isOpen.value) {
      e.stopPropagation();
      close(true);
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    // Arrows on the trigger open the menu and focus the first/last item
    if (!isOpen.value) {
      if (e.target !== triggerRef.value) return;
      e.preventDefault();
      isOpen.value = true;
      await nextTick();
      const list = items();
      (e.key === "ArrowUp" ? list[list.length - 1] : list[0])?.focus();
      return;
    }
    const list = items();
    if (list.length === 0) return;
    e.preventDefault();
    const index = list.indexOf(document.activeElement);
    let target;
    if (e.key === "Home") target = list[0];
    else if (e.key === "End") target = list[list.length - 1];
    else if (e.key === "ArrowDown") target = list[(index + 1) % list.length];
    else target = list[(index - 1 + list.length) % list.length];
    target.focus();
  };

  const onDocumentClick = (e) => {
    if (isOpen.value && !rootRef.value?.contains(e.target))
      isOpen.value = false;
  };

  onMounted(() => document.addEventListener("click", onDocumentClick));
  onBeforeUnmount(() => document.removeEventListener("click", onDocumentClick));

  return { toggle, close, onFocusOut, onKeydown };
}
