import '@fontsource-variable/roboto/wght.css';
import './app.css';
import { render } from 'solid-js/web';
import App from './App';
import { applyTheme, getStoredTheme } from './lib/theme';

applyTheme(getStoredTheme());

const target = document.getElementById('app');
if (!target) throw new Error('missing #app root element');

render(() => <App />, target);
