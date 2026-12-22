import { createApp } from 'vue';
import Popup from './Popup.vue';
import './ui.css';

document.documentElement.lang = chrome.i18n.getUILanguage();
createApp(Popup).mount('#app');
