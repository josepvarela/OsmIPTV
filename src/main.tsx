import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { ProfilePickerScreen } from './screens/ProfilePickerScreen';
import { localProfiles } from './lib/localProfiles';
import './styles/index.css';
import './styles/textSize.css';
import { installTvDebug } from './debug/tvDebug';
import { logPlayback } from './lib/playbackLog';
import { isLegacyVideoTv } from './lib/tvMemory';
import { startSplash, completeSplashTask } from './lib/splash';

installTvDebug();

// Tizen 6.0 and older: use the compatible video preview layer.
if (isLegacyVideoTv()) document.documentElement.classList.add('legacy-video');

logPlayback({ kind: 'info', player: 'OsmTV', detail: 'inicio standalone IPTV' });

const Root: React.FC = () => {
  const [picking, setPicking] = useState(() => localProfiles.needsPicker());
  useEffect(() => {
    startSplash();
    // The profile picker replaces App on a fresh session. Complete its startup
    // tasks here too, otherwise App's splash effect never runs and covers it.
    if (picking) {
      completeSplashTask('catalog');
      completeSplashTask('images');
      completeSplashTask('live');
    }
  }, []);
  if (picking) return <ProfilePickerScreen onDone={() => setPicking(false)} />;
  return <App />;
};

const rootEl = document.getElementById('root');
if (rootEl) ReactDOM.createRoot(rootEl).render(<Root />);
