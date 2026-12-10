import { createApp } from 'vue'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './styles/style.css';
import App from './App.vue'
import { createPinia } from 'pinia';
const pinia = createPinia();

createApp(App)
.use(pinia)
.mount('#app')
