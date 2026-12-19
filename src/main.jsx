import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles/app.css';
import { UDLProvider } from './context/UDLContext';
import { App } from './App';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <UDLProvider>
      <App />
    </UDLProvider>
  </React.StrictMode>
);
