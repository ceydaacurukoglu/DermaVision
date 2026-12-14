// Grad-CAM ısı haritası (10x10, 0-1) -> fotoğrafın üstüne çizilecek renkli hücreler.
// Saf JavaScript (ekran bağımsız) olduğu için ayrıca test edilebilir.

const kisitla = (v) => Math.max(0, Math.min(1, v));
const hex = (v) => Math.round(kisitla(v) * 255).toString(16).padStart(2, '0');

// "jet" renk skalası: düşük = mavi, orta = yeşil/sarı, yüksek = kırmızı
export function isiRengi(v) {
  const r = 1.5 - Math.abs(4 * v - 3);
  const g = 1.5 - Math.abs(4 * v - 2);
  const b = 1.5 - Math.abs(4 * v - 1);
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

// Çift doğrusal (bilinear) büyütme: n x n -> m x m (düz dizi)
export function buyut(isi, n, m) {
  const c = new Array(m * m);
  for (let y = 0; y < m; y++) {
    const sy = Math.max(0, ((y + 0.5) / m) * n - 0.5);
    const y0 = Math.min(n - 1, Math.floor(sy));
    const y1 = Math.min(n - 1, y0 + 1);
    const ty = sy - y0;
    for (let x = 0; x < m; x++) {
      const sx = Math.max(0, ((x + 0.5) / m) * n - 0.5);
      const x0 = Math.min(n - 1, Math.floor(sx));
      const x1 = Math.min(n - 1, x0 + 1);
      const tx = sx - x0;
      const ust = isi[y0 * n + x0] * (1 - tx) + isi[y0 * n + x1] * tx;
      const alt = isi[y1 * n + x0] * (1 - tx) + isi[y1 * n + x1] * tx;
      c[y * m + x] = ust * (1 - ty) + alt * ty;
    }
  }
  return c;
}

// Çizilecek hücreler: {x, y, renk, opaklik}. Düşük değerler (modelin önemsemediği yerler) şeffaf bırakılır.
export function isiHucreleri(isi, m = 40, esik = 0.15, azamiOpaklik = 0.7) {
  const n = Math.round(Math.sqrt(isi.length));
  const b = buyut(isi, n, m);
  const hucre = [];
  for (let y = 0; y < m; y++) {
    for (let x = 0; x < m; x++) {
      const v = b[y * m + x];
      if (v < esik) continue;
      hucre.push({ x, y, renk: isiRengi(v), opaklik: Math.min(azamiOpaklik, 0.25 + v * 0.5) });
    }
  }
  return hucre;
}
