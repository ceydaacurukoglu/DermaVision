// Fotoğrafı modelin girdisine hazırlar: 299x299 RGB, 0-255 aralığında float32 (HWC düzeni).
// Ölçekleme model içinde yapıldığı için burada ayrıca normalize edilmez.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import jpeg from 'jpeg-js';
import AYAR from '../../assets/uygulama_ayarlari.json';

export const BOYUT = AYAR.img_boyutu; // 299

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_TERS = (() => {
  const t = new Int16Array(128).fill(-1);
  for (let i = 0; i < B64.length; i++) t[B64.charCodeAt(i)] = i;
  return t;
})();

// React Native'de Buffer yok: base64 metnini kendimiz Uint8Array'e çeviriyoruz.
export function base64Coz(b64) {
  const s = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const cikti = new Uint8Array(Math.floor((s.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < s.length; i += 4) {
    const a = B64_TERS[s.charCodeAt(i)];
    const b = B64_TERS[s.charCodeAt(i + 1)];
    const c = i + 2 < s.length ? B64_TERS[s.charCodeAt(i + 2)] : -1;
    const d = i + 3 < s.length ? B64_TERS[s.charCodeAt(i + 3)] : -1;
    cikti[o++] = (a << 2) | (b >> 4);
    if (c >= 0) cikti[o++] = ((b & 15) << 4) | (c >> 2);
    if (d >= 0) cikti[o++] = ((c & 3) << 6) | d;
  }
  return cikti.subarray(0, o);
}

// JPEG baytları -> Float32Array(BOYUT*BOYUT*3)
export function jpegtenFloat(bayt) {
  const r = jpeg.decode(bayt, { useTArray: true, formatAsRGBA: true });
  if (r.width !== BOYUT || r.height !== BOYUT) throw new Error(`Beklenmeyen görüntü boyutu: ${r.width}x${r.height}`);
  const rgba = r.data;
  const f = new Float32Array(BOYUT * BOYUT * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4) {
    f[j++] = rgba[i];
    f[j++] = rgba[i + 1];
    f[j++] = rgba[i + 2];
  }
  return f;
}

export async function gorselHazirla(uri) {
  const ctx = ImageManipulator.manipulate(uri);
  ctx.resize({ width: BOYUT, height: BOYUT });
  const ref = await ctx.renderAsync();
  const s = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 1, base64: true });
  return jpegtenFloat(base64Coz(s.base64));
}

// Yatay ayna (sağ-sol)
export function yatayAyna(f) {
  const o = new Float32Array(f.length);
  for (let y = 0; y < BOYUT; y++) {
    for (let x = 0; x < BOYUT; x++) {
      const k = (y * BOYUT + x) * 3;
      const h = (y * BOYUT + (BOYUT - 1 - x)) * 3;
      o[k] = f[h]; o[k + 1] = f[h + 1]; o[k + 2] = f[h + 2];
    }
  }
  return o;
}

// Dikey ayna (üst-alt)
export function dikeyAyna(f) {
  const o = new Float32Array(f.length);
  const satir = BOYUT * 3;
  for (let y = 0; y < BOYUT; y++) o.set(f.subarray((BOYUT - 1 - y) * satir, (BOYUT - y) * satir), y * satir);
  return o;
}
