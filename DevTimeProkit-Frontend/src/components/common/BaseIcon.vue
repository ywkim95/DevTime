<template>
  <svg
    :class="sizes[size]"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path :d="path" />
  </svg>
</template>

<script setup lang="ts">
const sizes = {
  16: "size-icon-16",
  20: "size-icon-20",
  24: "size-icon-24",
  28: "size-icon-28",
  32: "size-icon-32",
  36: "size-icon-36",
  40: "size-icon-40",
  44: "size-icon-44",
  48: "size-icon-48",
};
type IconProps = {
  path: string;
  size?: keyof typeof sizes;
};

const props = withDefaults(defineProps<IconProps>(), {
  size: 24,
});
</script>

<style scoped></style>
