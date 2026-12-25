<template>
  <div v-if="isLoggedIn" class="relative">
    <button
      type="button"
      class="flex flex-row gap-3 items-center font-app-bold text-secondary text-body leading-body cursor-pointer group"
      :aria-expanded="isDropdownOpen"
      @click="toggleDropdown"
    >
      <!-- image 경로 store 추가 -->
      <img
        src="@/assets/ProfilePlaceholder.png"
        alt="Profile Image"
        class="w-10 h-10 rounded-full"
      />
      <span class="group-hover:underline">{{ nickname }}</span>
    </button>
    <div
      v-if="isDropdownOpen"
      class="absolute w-max top-full right-0 mt-2 z-1 px-3 rounded-app-sm border border-app-gray-300 bg-app-white text-gray-600 text-body leading-body font-app-medium"
    >
      <RouterLink
        to="/profile"
        class="flex flex-row gap-4 py-4 group border-b border-app-gray-300"
        @click="closeDropdown"
      >
        <BaseIcon :path="mdiAccountOutline" :size="20" />
        <span class="group-hover:underline">마이페이지</span>
      </RouterLink>
      <button class="flex flex-row gap-4 py-4 group" @click="handleLogout">
        <BaseIcon :path="mdiLogout" :size="20" />
        <span class="group-hover:underline">로그아웃</span>
      </button>
    </div>
    <MessageModal ref="logoutModalRef" title="로그아웃 하시겠습니까?" />
  </div>
  <div v-else class="flex flex-row gap-9 font-app-semibold">
    <RouterLink to="/login" class="hover:underline">로그인</RouterLink>
    <RouterLink to="/register" class="hover:underline">회원가입</RouterLink>
  </div>
</template>

<script setup lang="ts">
import { RouterLink, useRouter } from "vue-router";
import { ref, useTemplateRef } from "vue";
import BaseIcon from "../BaseIcon.vue";
import { mdiAccountOutline, mdiLogout } from "@mdi/js";
import MessageModal from "../Modal/MessageModal.vue";

const router = useRouter();

const isLoggedIn = ref<boolean>(true); // store
const nickname = ref<string>("DevTime"); // store
const isDropdownOpen = ref<boolean>(false);
const logoutModalRef = useTemplateRef("logoutModalRef");

function toggleDropdown() {
  isDropdownOpen.value = !isDropdownOpen.value;
}
function closeDropdown() {
  isDropdownOpen.value = false;
}

async function handleLogout() {
  if (!logoutModalRef.value) return;

  const result = await logoutModalRef.value.open();

  if (result) {
    // TODO: add logout restful api(성공일 시 메인 페이지로 강제 이동/같은 페이지라도..)
    isLoggedIn.value = false;
    router.push("/");
  }
}
</script>
