// Runs the gallery on its own. The app's styles are loaded so components are tested against them.
import React from 'react';
import { createRoot } from 'react-dom/client';
import '../../index.css';
import '../../components.css';
import ComponentGallery from './ComponentGallery.jsx';

createRoot(document.getElementById('cl-gallery-root')).render(
  <React.StrictMode>
    <ComponentGallery />
  </React.StrictMode>,
);
