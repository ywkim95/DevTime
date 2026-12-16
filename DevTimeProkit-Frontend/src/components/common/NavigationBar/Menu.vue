<template>
  <li>
    <RouterLink
      :to="path"
      class="hover:underline"
      exact-active-class="font-app-bold"
    >
      {{ title }}
    </RouterLink>
  </li>
</template>

<script setup lang="ts">
type MenuProps = {
  title: string;
  path: string;
};

const { title, path } = defineProps<MenuProps>();
</script>
