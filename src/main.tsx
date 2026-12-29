import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Notes body: Literata. UI, questions, tables, key points: IBM Plex Sans.
// latin-ext is only downloaded when a page uses one of its characters (it carries the rupee sign).
import '@fontsource/literata/latin-400.css';
import '@fontsource/literata/latin-ext-400.css';
import '@fontsource/literata/latin-400-italic.css';
import '@fontsource/literata/latin-600.css';
import '@fontsource/literata/latin-ext-600.css';
import '@fontsource/literata/latin-700.css';
import '@fontsource/literata/latin-ext-700.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-ext-400.css';
import '@fontsource/ibm-plex-sans/latin-400-italic.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-ext-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import '@fontsource/ibm-plex-sans/latin-ext-700.css';
import './styles.css';
import { App } from './App';
import { applyTheme } from './lib/theme';
import { themeStore } from './lib/store';

applyTheme(themeStore.get());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
