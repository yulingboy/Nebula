import { createApp } from 'vue';
import App from './App.vue';
import { initNebulaBridge } from './bridge';
import router from './router';
import './style.css';

const app = createApp(App);
app.use(router);
initNebulaBridge(router);
app.mount('#app');
