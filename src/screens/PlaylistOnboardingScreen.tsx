import React, { useState } from 'react';
import { BrandLogo } from '../components/common/BrandLogo';
import { iptvService } from '../services/iptvService';

interface PlaylistOnboardingScreenProps {
  onDone: () => void;
}

/** First-run setup: OsmTV is a player, so the user adds their own M3U/M3U8 playlist. */
export const PlaylistOnboardingScreen: React.FC<PlaylistOnboardingScreenProps> = ({ onDone }) => {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  const addUrl = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const list = await iptvService.addFromUrl(name, url);
      setMessage({ text: `«${list.name}» se agregó correctamente.` });
      onDone();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'No se pudo agregar la lista.', error: true });
    } finally {
      setBusy(false);
    }
  };

  const importFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!/\\.m3u8?$/i.test(file.name)) {
      setMessage({ text: 'Selecciona un archivo .m3u o .m3u8.', error: true });
      event.target.value = '';
      return;
    }
    setBusy(true);
    setMessage(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const list = await iptvService.importText(name || file.name.replace(/\\.m3u8?$/i, ''), String(reader.result || ''));
        setMessage({ text: `«${list.name}» se importó correctamente.` });
        onDone();
      } catch (error) {
        setMessage({ text: error instanceof Error ? error.message : 'No se pudo importar el archivo.', error: true });
      } finally {
        setBusy(false);
        event.target.value = '';
      }
    };
    reader.onerror = () => {
      setMessage({ text: 'No se pudo leer el archivo seleccionado.', error: true });
      setBusy(false);
      event.target.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <main style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 40, boxSizing: 'border-box', background: '#080b11', color: '#fff', fontFamily: 'Arial, sans-serif' }}>
      <div style={{ marginBottom: 28 }}><BrandLogo /></div>
      <h1 style={{ margin: '0 0 12px', fontSize: 38, textAlign: 'center' }}>Agrega tu lista de reproducción</h1>
      <p style={{ maxWidth: 720, margin: '0 0 30px', color: '#aab0bd', fontSize: 20, lineHeight: 1.5, textAlign: 'center' }}>
        Para comenzar, importa una lista IPTV M3U/M3U8 desde un archivo o pega su URL. OsmTV no incluye canales ni requiere iniciar sesión.
      </p>
      <section style={{ width: 'min(760px, 100%)', display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 14 }}>
        <label style={{ display: 'grid', gap: 8, color: '#c5cad4', fontSize: 16 }}>
          Nombre (opcional)
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Mi lista IPTV" style={{ minWidth: 0, padding: 16, borderRadius: 10, border: '1px solid #3b4250', background: '#151a24', color: '#fff', fontSize: 18 }} />
        </label>
        <label style={{ display: 'grid', gap: 8, color: '#c5cad4', fontSize: 16 }}>
          URL M3U/M3U8
          <input value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addUrl(); }} placeholder="https://servidor/lista.m3u" style={{ minWidth: 0, padding: 16, borderRadius: 10, border: '1px solid #3b4250', background: '#151a24', color: '#fff', fontSize: 18 }} />
        </label>
      </section>
      <div style={{ display: 'flex', gap: 14, marginTop: 22, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button disabled={busy || !url.trim()} onClick={addUrl} style={{ padding: '15px 26px', border: 0, borderRadius: 10, background: '#7c3aed', color: '#fff', fontSize: 18, fontWeight: 700, opacity: busy || !url.trim() ? 0.55 : 1 }}>
          {busy ? 'Agregando…' : 'Agregar lista por URL'}
        </button>
        <label style={{ padding: '15px 26px', borderRadius: 10, background: '#202735', color: '#fff', fontSize: 18, fontWeight: 700, cursor: 'pointer' }}>
          Importar archivo M3U
          <input type="file" accept=".m3u,.m3u8,audio/x-mpegurl,application/vnd.apple.mpegurl,text/plain" onChange={importFile} disabled={busy} style={{ display: 'none' }} />
        </label>
      </div>
      {message && <p role="status" style={{ marginTop: 20, color: message.error ? '#ff8585' : '#78e0a2', fontSize: 17 }}>{message.text}</p>}
      <p style={{ marginTop: 26, color: '#727b8b', fontSize: 14 }}>Tus listas se guardan localmente en este dispositivo.</p>
    </main>
  );
};
