/* import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { BrowserRouter } from 'react-router-dom';
import './index.css'; // o el archivo donde tengas tus estilos


ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import './styles/modo-oscuro.css';
import './utils/auth';

// Aplicar el tema guardado antes del primer render (evita un destello en claro)
try {
  if (localStorage.getItem('tema') === 'oscuro') {
    document.documentElement.classList.add('modo-oscuro');
  }
} catch {
  /* almacenamiento no disponible */
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
