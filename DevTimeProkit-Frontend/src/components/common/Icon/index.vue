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
  24: "size-icon-24",
  32: "size-icon-32",
  40: "size-icon-40",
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
