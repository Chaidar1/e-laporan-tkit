import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles/app.css';
import { UDLProvider } from './context/UDLContext';
import { App } from './App';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Abaikan jika browser memblokir pendaftaran service worker (mis. mode privat ketat)
    });
  });
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <UDLProvider>
      <App />
    </UDLProvider>
  </React.StrictMode>
);
