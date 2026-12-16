<template>
  <div
    v-if="isLoggedIn"
    class="flex flex-row gap-3 items-center font-app-bold text-secondary text-body leading-body cursor-pointer group"
    @click="toggleDropdown"
  >
    <!-- image 경로 store 추가 -->
    <img
      src="@/assets/ProfilePlaceholder.png"
      alt="Profile Image"
      class="w-10 h-10 rounded-full"
    />
    <span class="group-hover:underline">{{ nickname }}</span>
  </div>
  <div v-else class="flex flex-row gap-9 font-app-semibold">
    <RouterLink to="/login" class="hover:underline">로그인</RouterLink>
    <RouterLink to="/register" class="hover:underline">회원가입</RouterLink>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from "vue-router";
import { ref } from "vue";
const isLoggedIn = ref<boolean>(true); // store
const nickname = ref<string>("tony_engineer"); // store
const isOpenedDropdown = ref<boolean>(false); // composable? 또는 자체 구현(아마 드롭다운이 2개 밖에 없어서 직접 구현이 좋을지도?)

const toggleDropdown = (event: Event) => {
  // TODO: dropdown 구현 필요
  if (event instanceof PointerEvent) {
    isOpenedDropdown.value = !isOpenedDropdown.value;
    console.log(event);
  }
};
</script>
