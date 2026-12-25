<template>
  <BaseModal
    v-model:is-show="isShow"
    :aria-labelledby="titleId"
    @close="handleClose"
  >
    <div class="w-82">
      <div class="flex flex-col gap-2">
        <h2
          :id="titleId"
          :class="
            content
              ? 'font-app-semibold text-title leading-title text-app-gray-800'
              : 'font-app-medium text-subtitle leading-subtitle text-app-gray-700'
          "
        >
          {{ title }}
        </h2>

        <p
          v-if="content"
          class="font-app-medium text-body leading-body text-app-gray-600"
        >
          {{ content }}
        </p>
      </div>
    </div>
    <!-- buttons -->
    <div class="flex justify-end gap-4 w-full">
      <BaseButton
        v-if="showCancel"
        type="button"
        variant="tertinary"
        @click="handleCancel"
      >
        <slot name="cancel">취소</slot>
      </BaseButton>
      <BaseButton type="button" @click="handleConfirm">
        <slot name="confirm">확인</slot>
      </BaseButton>
    </div>
  </BaseModal>
</template>

<script setup lang="ts">
import BaseButton from "@/components/common/BaseButton.vue";
import BaseModal from "./BaseModal.vue";
import { onBeforeUnmount, ref, useId } from "vue";

type MessageModalProps = {
  title: string;
  content?: string;
  showCancel?: boolean;
};

const props = withDefaults(defineProps<MessageModalProps>(), {
  content: "",
  showCancel: true,
});

const titleId = useId();
const isShow = ref<boolean>(false);

let confirmed = false;
let resolveModal: ((result: boolean) => void) | null = null;

function handleOpen(): Promise<boolean> {
  if (resolveModal) return Promise.resolve(false);

  return new Promise<boolean>((resolve) => {
    resolveModal = resolve;
    confirmed = false;
    isShow.value = true;
  });
}

function handleConfirm() {
  confirmed = true;
  isShow.value = false;
}

function handleCancel() {
  confirmed = false;
  isShow.value = false;
}

function handleClose() {
  resolveModal?.(confirmed);
  resolveModal = null;
}

onBeforeUnmount(() => {
  resolveModal?.(false);
  resolveModal = null;
});

defineExpose({
  open: handleOpen,
});
</script>
