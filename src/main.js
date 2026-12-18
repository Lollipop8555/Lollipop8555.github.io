import 'virtual:google-fonts'
import { createApp } from 'vue'
import App from './App.vue'
import { registerServiceWorker } from './pwa.js'
import './styles.css'

createApp(App).mount('#app')
registerServiceWorker()
