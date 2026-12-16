<template>
  <header
    class="flex flex-row items-center justify-between gap-12 max-w-300 text-secondary text-body leading-body"
  >
    <RouterLink to="/">
      <img
        src="@/assets/LogoHorizontalColor.png"
        alt="DevTime Logo"
        class="w-37 h-10"
      />
    </RouterLink>
    <nav aria-label="주 메뉴" class="flex-1">
      <ul
        class="flex flex-row items-center justify-start gap-9 font-app-semibold has-[[aria-current=page]]:font-app-medium"
      >
        <Menu title="대시보드" path="/dashboard" />
        <Menu title="랭킹" path="/ranking" />
      </ul>
    </nav>
    <AccountSection />
  </header>
</template>

<script setup lang="ts">
import { RouterLink } from "vue-router";
import AccountSection from "./AccountSection.vue";
import Menu from "./Menu.vue";
</script>
