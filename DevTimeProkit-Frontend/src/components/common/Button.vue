<template>
  <button :class="defaultClass" v-bind="$attrs" class="">
    <slot>Button</slot>
  </button>
</template>

<script setup lang="ts">
// imports
import { computed } from "vue";

// types
type ButtonVariant = "primary" | "secondary" | "tertinary";
type ButtonProps = {
  variant?: ButtonVariant;
};
const ButtonStaticStyle: string =
  "font-app-semibold text-subtitle leading-subtitle rounded-app-sm h-12 px-app-16 enabled:hover:overlay-hover enabled:active:overlay-active enabled:focus-visible:outline-[1.5px] enabled:focus-visible:outline-state-focus enabled:focus-visible:outline-offset-0";
const ButtonColorStyle = {
  primary:
    "bg-primary text-app-white disabled:bg-state-disabled disabled:text-app-gray-300",
  secondary:
    "bg-primary-10 text-primary disabled:bg-app-gray-200 disabled:text-state-disabled",
  tertinary:
    "bg-app-gray-50 text-primary disabled:bg-app-gray-200 disabled:text-state-disabled",
} satisfies Record<ButtonVariant, string>;

const props = withDefaults(defineProps<ButtonProps>(), {
  variant: "primary",
});

const defaultClass = computed<string>(
  () => `${ButtonStaticStyle} ${ButtonColorStyle[props.variant]}`,
);
</script>
