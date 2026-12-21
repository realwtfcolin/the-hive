import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './design/tokens.css';
import './app/shell.css';
import { applySettings, loadSettings } from './panes/settings-model';

applySettings(loadSettings());

createRoot(document.getElementById('root')!).render(<App />);
