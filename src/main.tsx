import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { PlaylistOnboardingScreen } from './screens/PlaylistOnboardingScreen';
import { iptvService } from './services/iptvService';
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
  // No Telegram/account login: a new installation starts by asking for the user's own playlist.
  const [needsPlaylist, setNeedsPlaylist] = useState(() => iptvService.enabledLists().length === 0);

  useEffect(() => {
    startSplash();
    if (needsPlaylist) {
      // There is no catalogue to preload before the first playlist is imported.
      completeSplashTask('catalog');
      completeSplashTask('images');
      completeSplashTask('live');
    }
  }, []);

  if (needsPlaylist) {
    return <PlaylistOnboardingScreen onDone={() => setNeedsPlaylist(false)} />;
  }
  return <App />;
};

const rootEl = document.getElementById('root');
if (rootEl) ReactDOM.createRoot(rootEl).render(<Root />);
