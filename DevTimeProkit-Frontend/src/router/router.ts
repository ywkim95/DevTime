import { createRouter, createWebHistory } from "vue-router";
import routes from "./routes";

const router = createRouter({
  routes,
  history: createWebHistory(),
});

// router.beforeEach((to, from, next) => {
//   const authStore = useAuthStore();

//   if (to.meta.requiresAuth && !authStore.isLoggedIn) {
//     return {
//       name: "Login",
//       query: { redirect: to.fullPath },
//     };
//   }
// });

export default router;
