import '@fontsource-variable/roboto/wght.css';
import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';
import { applyTheme, getStoredTheme } from './lib/theme';

applyTheme(getStoredTheme());

const target = document.getElementById('app');
if (!target) throw new Error('missing #app root element');

export default mount(App, { target });
