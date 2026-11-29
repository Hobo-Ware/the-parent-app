import '@fontsource-variable/roboto/wght.css';
import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';
import { browserInstallEnvironment } from './lib/browserInstallEnvironment';
import { createInstallApp } from './lib/installApp';
import { registerServiceWorker } from './lib/registerServiceWorker';
import { applyTheme, getStoredTheme } from './lib/theme';

applyTheme(getStoredTheme());
registerServiceWorker();

// The browser fires beforeinstallprompt early, so the listener cannot wait for the app to mount.
const installApp = createInstallApp(browserInstallEnvironment());

const target = document.getElementById('app');
if (!target) throw new Error('missing #app root element');

export default mount(App, { target, props: { installApp } });
