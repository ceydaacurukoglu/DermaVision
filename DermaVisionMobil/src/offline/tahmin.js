// Cihaz içi (internetsiz) tahmin: TFLite modeli + klinik vektör + 3'lü TTA.
// Çıktı biçimi backend'in döndürdüğü "tahmin" ile aynıdır, sonuç ekranı değişmez.
import AYAR from '../../assets/uygulama_ayarlari.json';
import { dikeyAyna, gorselHazirla, yatayAyna } from './gorsel';
import { SINIF_ADLARI, klinikOzellikler, klinikVektor, kullanilanBilgiler } from './onisleme';

let modelSozu = null;
const ISI_N = 10; // Grad-CAM ızgara boyutu (Xception son katmanı 10x10)

// Takılmaya karşı zaman aşımı: süre dolarsa hata fırlatılır ve sunucu modeline geçilir.
const zamanAsimi = (p, ms, ad) =>
  Promise.race([p, new Promise((_, ret) => setTimeout(() => ret(new Error(`${ad} zaman aşımı (${ms / 1000} sn)`)), ms))]);
const simdi = () => Date.now();

// Model dosyası uygulamaya gömülüdür. Expo Go'da yerel modül olmadığı için burada hata fırlar;
// çağıran taraf bu durumda sunucu tahminine geçer.
function modelYukle() {
  if (!modelSozu) {
    modelSozu = Promise.resolve()
      .then(() => {
        console.log('[yerel] model yükleniyor...');
        const t0 = simdi();
        const { loadTensorflowModel } = require('react-native-fast-tflite');
        return zamanAsimi(loadTensorflowModel(require('../../assets/xception_klinik_gradcam_f16.tflite'), []), 90000, 'Model yükleme')
          .then((m) => { console.log(`[yerel] model yüklendi (${simdi() - t0} ms)`); return m; });
      })
      .catch((e) => {
        modelSozu = null; // bir sonraki denemede yeniden dene
        throw e;
      });
  }
  return modelSozu;
}

export async function yerelModelHazirMi() {
  try {
    await modelYukle();
    return true;
  } catch (e) {
    return false;
  }
}

// Modelin girdilerinin sırası dönüştürmede değişebilir: adlara (goruntu / klinik) göre eşleştir.
function girdiSirasi(model) {
  const ad = model.inputs.map((t) => String(t.name).toLowerCase());
  let g = ad.findIndex((a) => a.includes('goruntu'));
  let k = ad.findIndex((a) => a.includes('klinik'));
  if (g < 0 || k < 0) {
    g = model.inputs.findIndex((t) => t.shape.length === 4);
    k = model.inputs.findIndex((t) => t.shape.length === 2);
  }
  if (g < 0 || k < 0) throw new Error('Model girdileri tanınamadı');
  return { g, k };
}

export async function yerelTahmin({ uri, yas, cinsiyet, bolge, belirtiler }) {
  const model = await modelYukle();
  const { g, k } = girdiSirasi(model);

  const oz = klinikOzellikler({ yas, cinsiyet, bolge, belirtiler });
  const klinik = klinikVektor(oz);
  let t0 = simdi();
  const goruntu = await zamanAsimi(gorselHazirla(uri), 30000, 'Görüntü hazırlama');
  console.log(`[yerel] görüntü hazır (${simdi() - t0} ms)`);

  const siniflar = AYAR.siniflar;
  const toplam = new Float64Array(siniflar.length);
  const surumler = [goruntu, yatayAyna(goruntu), dikeyAyna(goruntu)]; // TTA
  let isi = null;
  let n = 0;
  for (const s of surumler) {
    const girdi = [null, null];
    girdi[g] = s.buffer;
    girdi[k] = klinik.buffer;
    t0 = simdi();
    const cikti = await zamanAsimi(model.run(girdi), 60000, 'Model çalıştırma');
    console.log(`[yerel] model çalıştı (${simdi() - t0} ms)`);
    // Model iki çıktı verir: olasılıklar (6 sayı) ve Grad-CAM ısı haritası (10x10 = 100 sayı). Sıra yerine boyuta bakılır.
    let p = null;
    for (const o of cikti) {
      const f = new Float32Array(o);
      if (f.length === siniflar.length) p = f;
      else if (f.length === ISI_N * ISI_N && isi === null && n === 0) isi = Array.from(f, (v) => Math.round(v * 1000) / 1000); // ısı haritası yalnızca orijinal görüntüden
    }
    if (!p) throw new Error('Model çıktısı tanınamadı');
    n += 1;
    for (let i = 0; i < siniflar.length; i++) toplam[i] += p[i] / surumler.length;
  }

  let en = 0;
  for (let i = 1; i < siniflar.length; i++) if (toplam[i] > toplam[en]) en = i;
  const dagilim = {};
  siniflar.forEach((s, i) => { dagilim[s] = Math.round(toplam[i] * 10000) / 10000; });
  return {
    sinif: siniflar[en],
    sinif_adi: SINIF_ADLARI[siniflar[en]] || siniflar[en],
    olasilik: Math.round(toplam[en] * 10000) / 10000,
    dagilim,
    kullanilan_bilgiler: kullanilanBilgiler(oz),
    isi, // 10x10 Grad-CAM (0-1), sonuç ekranında fotoğrafın üstüne çizilir
    kaynak: 'cihaz',
  };
}
