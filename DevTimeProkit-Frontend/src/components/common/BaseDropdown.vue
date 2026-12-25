<template>
  <div class="relative min-w-0" :class="wrapperClass">
    <select
      v-model="selected"
      v-bind="$attrs"
      :name="name"
      :id="id ?? dropdownId"
      :disabled="disabled"
      :required="required"
      :class="selectClass"
      :aria-invalid="!disabled && isError"
    >
      <button class="w-full min-w-0 text-left">
        <selectedcontent class="block truncate" />
      </button>
      <option value="" disabled hidden>
        {{ placeholder }}
      </option>
      <option
        v-for="{ label, value } in itemList"
        :key="value"
        :value="value"
        :class="optionClass"
      >
        {{ label }}
      </option>
    </select>
    <BaseIcon :path="mdiChevronDown" :class="iconClass" />
  </div>
</template>

<script setup lang="ts" generic="T extends DropdownItem">
import { computed, useId } from "vue";
import { mdiChevronDown } from "@mdi/js";

import type { DropdownItem } from "@/types/dropdown";
import BaseIcon from "@/components/common/BaseIcon.vue";

type DropdownProps = {
  id?: string;
  name?: string;
  itemList: T[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  isError?: boolean;
  wrapperClass?: string;
};

defineOptions({
  inheritAttrs: false,
});

const dropdownId = useId();

withDefaults(defineProps<DropdownProps>(), {
  placeholder: "선택해 주세요",
  disabled: false,
  required: false,
  isError: false,
});

const selected = defineModel<T["value"] | "">({
  default: "",
});

// select class
const defaultSelectClass =
  "peer w-full min-w-0 truncate text-body leading-body bg-app-gray-50 py-3 pl-4 pr-12 rounded-app-sm";
const disabledSelectClass =
  "disabled:cursor-not-allowed disabled:bg-app-gray-300 disabled:text-state-disabled";
const errorSelectClass = "aria-invalid:ring-1 aria-invalid:ring-negative";
const selectClass = computed(() => [
  defaultSelectClass,
  errorSelectClass,
  disabledSelectClass,
  selected.value === "" ? "text-app-gray-300" : "text-app-gray-600",
]);

// option class
const defaultOptionClass =
  "whitespace-normal wrap-anywhere gap-0 px-0 py-4 font-app-medium text-body leading-body text-app-gray-600 bg-transparent";
const focusOptionClass =
  "focus-visible:outline-none focus-visible:text-primary focus:outline-none focus:text-primary";
const hoverOptionClass = "hover:text-primary hover:checked:text-secondary";
const checkedOptionClass =
  "checked:text-secondary checked:bg-transparent checked:font-app-bold";
const optionClass = [
  defaultOptionClass,
  focusOptionClass,
  hoverOptionClass,
  checkedOptionClass,
];

// icon class
const defaultIconClass =
  "pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-secondary transition-transform duration-200";
const peerIconClass = "peer-open:rotate-180 peer-disabled:text-state-disabled";
const iconClass = [defaultIconClass, peerIconClass];
</script>

<style scoped>
@reference "@/styles/style.css";
@reference "tailwindcss";

/* 기본 스타일 및 폴백 */
select {
  appearance: none;
}

@supports (appearance: base-select) and selector(::picker(select)) {
  select,
  select::picker(select) {
    appearance: base-select;
  }

  select::picker(select) {
    @apply mt-2 max-h-85 px-3 py-2 rounded-app-sm border border-app-gray-300 overflow-y-auto min-w-[anchor-size(width)] w-max max-w-[calc(100vw-2rem)] bg-app-white;
  }

  select::picker-icon {
    @apply hidden;
  }

  option:not(:last-child) {
    @apply border-b border-app-gray-300;
  }

  option::checkmark {
    @apply hidden;
  }
}
</style>
