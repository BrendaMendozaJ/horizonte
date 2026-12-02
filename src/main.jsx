import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import '@fontsource/fraunces/500-italic.css';
import '@fontsource/baloo-2/latin-800.css'; // solo para el título de marca «Horizonte» (variable --fuente-marca)
import './styles/tokens.css';
import './styles/base.css';
import './styles/app.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
