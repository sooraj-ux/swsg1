import {createRoot} from 'react-dom/client';
// Anek: one family with matching Latin, Tamil, Devanagari, Kannada and Telugu
// letters. Bundled with the app so it works offline in the Android build too.
import '@fontsource-variable/anek-latin/wdth.css';
import '@fontsource-variable/anek-tamil/wdth.css';
import '@fontsource-variable/anek-devanagari/wdth.css';
import '@fontsource-variable/anek-kannada/wdth.css';
import '@fontsource-variable/anek-telugu/wdth.css';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
