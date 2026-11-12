import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseM3u } from '../src/services/iptvService.ts';

test('parses M3U metadata and direct HLS channel URLs', () => {
  const channels = parseM3u([
    '#EXTM3U',
    '#EXTINF:-1 tvg-id="news.one" tvg-name="Noticias Uno" tvg-logo="https://img.example/logo.png" group-title="news",Noticias Uno',
    'https://stream.example/news/index.m3u8'
  ].join('\n'));
  assert.equal(channels.length, 1);
  assert.equal(channels[0].name, 'Noticias Uno');
  assert.equal(channels[0].logo, 'https://img.example/logo.png');
  assert.equal(channels[0].url, 'https://stream.example/news/index.m3u8');
  assert.equal(channels[0].now, 'Noticias');
});

test('supports plain URL entries, removes duplicates and ignores non-HTTP schemes', () => {
  const channels = parseM3u([
    '#EXTM3U',
    'https://stream.example/one.m3u8',
    'https://stream.example/one.m3u8',
    'file:///tmp/video.m3u8',
    'javascript:alert(1)'
  ].join('\n'));
  assert.equal(channels.length, 1);
  assert.equal(channels[0].name, 'Canal');
});

test('filters adult-labelled entries from imported playlists', () => {
  const channels = parseM3u([
    '#EXTM3U',
    '#EXTINF:-1 group-title="Noticias",Canal público',
    'https://stream.example/public.m3u8',
    '#EXTINF:-1 group-title="Adultos",Canal restringido',
    'https://stream.example/adult.m3u8'
  ].join('\n'));
  assert.equal(channels.length, 1);
  assert.equal(channels[0].name, 'Canal público');
});

test('rejects invalid and empty playlists', () => {
  assert.throws(() => parseM3u('<html>no es M3U</html>'), /M3U válida/);
  assert.throws(() => parseM3u('#EXTM3U\n#EXT-X-TARGETDURATION:10'), /No se encontraron canales/);
});
