export const PLAYABLE = Object.freeze({
  s1: { title: 'Sonic 1 (2013)', engine: 'rsdkv4', namespace: 'sonic-jam-s1-base-v1' },
  s2: { title: 'Sonic 2 (2013)', engine: 'rsdkv4', namespace: 'sonic-jam-s2-base-v1' },
  cd: { title: 'Sonic CD (2011)', engine: 'rsdkv3', namespace: 'sonic-jam-cd-v1' },
});
export function identify(data) {
  if (!(data instanceof Uint8Array) || data.length < 8) throw new Error('Empty or truncated game archive.');
  return new TextDecoder('ascii').decode(data.subarray(0, 6));
}
export function validateData(gameId, data) {
  const game = PLAYABLE[gameId];
  if (!game) throw new Error('This game is not connected in this build.');
  const header = identify(data);
  if (header === 'RSDKv3' || header === 'RSDKv4') {
    throw new Error('This is an Origins-style pack. This build targets the original mobile/standalone data. Import Data.rsdk.xmf from your Android APK (rename it Data.rsdk). Origins conversion/audio support is not integrated.');
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (game.engine === 'rsdkv4') {
    if (header !== 'RSDKvB') throw new Error('Expected the original Sonic 1/2 mobile Data.rsdk (RSDKvB format).');
    const count = view.getUint16(6, true), tableEnd = 8 + count * 24;
    if (!count || tableEnd > data.length) throw new Error('Truncated or empty mobile RSDK file table.');
    for (let i=0; i<count; i++) {
      const entry = 8+i*24, offset = view.getUint32(entry+16, true), length = view.getUint32(entry+20, true) & 0x7fffffff;
      if (offset < tableEnd || offset+length > data.length) throw new Error('RSDK payload extends outside the archive.');
    }
  } else {
    if (header.startsWith('RSDK')) throw new Error('This is not a legacy Sonic CD mobile/standalone archive.');
    const tableEnd = view.getUint32(0,true), count = view.getUint16(4,true);
    if (tableEnd < 6 || tableEnd >= data.length || !count) throw new Error('Invalid Sonic CD folder table.');
    let cursor = 6;
    for (let i=0;i<count;i++) {
      if (cursor >= tableEnd) throw new Error('Truncated Sonic CD folder table.');
      const nameLength = data[cursor++];
      if (cursor+nameLength+4 > tableEnd) throw new Error('Truncated Sonic CD directory entry.');
      cursor += nameLength;
      const offset = view.getUint32(cursor,true); cursor += 4;
      if (offset >= data.length-tableEnd) throw new Error('Sonic CD directory extends outside the archive.');
    }
    if (cursor !== tableEnd) throw new Error('Sonic CD folder table size does not match its entries.');
  }
  // Metadata bounds are checked here; native decoding and gameplay still need engine verification.
  return game;
}
export function localPath(value) {
  if (typeof value !== 'string' || !value.startsWith('./vendor/') || value.includes('..') || /[?#\\]/.test(value)) {
    throw new Error('Invalid local engine path. Reinstall the engine.');
  }
  return new URL(value, location.href).href;
}
