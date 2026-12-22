<template>
  <dialog
    ref="dialogRef"
    class="m-auto bg-transparent overflow-visible"
    :closedby="closeOnEscape ? 'closerequest' : 'none'"
    @close="handleClose"
    @cancel="handleCancel"
    @click.self="handleBackdropClick"
  >
    <div
      class="flex flex-col justify-center items-start gap-6 p-6 rounded-app-lg shadow-modal-bottom-5 bg-app-white"
    >
      <!-- Modal content -->
      <!-- 추후 custom modal은 자체 구현 후 분리 진행으로 유도 -->
      <slot />
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { ref, watchPostEffect } from "vue";

type DialogProps = {
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
};

const isShow = defineModel<boolean>("isShow", {
  required: true,
});

const props = withDefaults(defineProps<DialogProps>(), {
  closeOnBackdrop: true,
  closeOnEscape: true,
});

const dialogRef = ref<HTMLDialogElement | null>(null);

function handleClose() {
  isShow.value = false;
}

function handleCancel(event: Event) {
  if (!props.closeOnEscape) {
    event.preventDefault();
  }
}

function handleBackdropClick(event: MouseEvent) {
  if (!props.closeOnBackdrop) return;

  const dialog = dialogRef.value;
  if (!dialog) return;

  const rect = dialog.getBoundingClientRect();
  const isOutside =
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom;

  if (isOutside) {
    isShow.value = false;
  }
}

watchPostEffect(() => {
  const dialog = dialogRef.value;
  if (!dialog) return;

  if (isShow.value && !dialog.open) {
    dialog.showModal();
  } else if (!isShow.value && dialog.open) {
    dialog.close();
  }
});
</script>
