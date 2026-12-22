import { createApp } from 'vue';
import Options from './Options.vue';
import './ui.css';

document.documentElement.lang = chrome.i18n.getUILanguage();
createApp(Options).mount('#app');
