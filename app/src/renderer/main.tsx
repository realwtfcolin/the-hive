import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './design/tokens.css';
import './app/shell.css';
import './app/panels.css';
import './app/podium.css';
import './app/status.css';
import { installSound } from './sound/sound';
import { applySettings, loadSettings } from './panes/settings-model';

applySettings(loadSettings());
installSound();

createRoot(document.getElementById('root')!).render(<App />);
