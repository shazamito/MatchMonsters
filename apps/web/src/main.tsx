import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import '@fontsource-variable/fredoka';
import './styles.css';

// Arte do jogo não pode ser copiada pelo menu de "segurar" (Chrome/Android) nem arrastada para fora.
const isArt = (t: EventTarget | null) =>
  t instanceof Element && (t.closest('img, svg, picture, .board, .scene, .menu-backdrop') !== null);
document.addEventListener('contextmenu', (e) => {
  if (isArt(e.target)) e.preventDefault();
});
document.addEventListener('dragstart', (e) => {
  if (isArt(e.target)) e.preventDefault();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
