import AuthLayout from "@/layouts/AuthLayout.vue";
import Layout from "@/layouts/Layout.vue";
import Dashboard from "@/views/Dashboard.vue";
import Home from "@/views/Home.vue";
import Login from "@/views/Login.vue";
import NotFound from "@/views/NotFound.vue";
import Profile from "@/views/Profile.vue";
import Ranking from "@/views/Ranking.vue";
import Register from "@/views/Register.vue";
import type { RouteRecordRaw } from "vue-router";

const routes: RouteRecordRaw[] = [
  {
    path: "/",
    component: AuthLayout,
    children: [
      {
        path: "",
        name: "Home",
        component: Home,
        meta: { requiresAuth: false },
      },

      {
        path: "/dashboard",
        name: "Dashboard",
        component: Dashboard,
        meta: { requiresAuth: true },
      },
      {
        path: "/ranking",
        name: "Ranking",
        component: Ranking,
        meta: { requiresAuth: true },
      },
      {
        path: "/profile",
        name: "Profile",
        component: Profile,
        meta: { requiresAuth: true },
      },
    ],
  },
  {
    path: "/",
    component: Layout,
    children: [
      {
        path: "/login",
        name: "Login",
        component: Login,
        meta: { requiresAuth: false },
      },
      {
        path: "/register",
        name: "Register",
        component: Register,
        meta: { requiresAuth: false },
      },
    ],
  },
  {
    path: "/:pathMatch(.*)*",
    name: "NotFound",
    component: NotFound,
  },
];

export default routes;
