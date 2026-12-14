// Klinik verinin modele girecek 88 sayılık vektöre çevrilmesi.
// backend/main.py içindeki klinik_vektor() / kullanici_ozellikleri() fonksiyonlarının JavaScript karşılığıdır
// (eğitim notebook'undaki KlinikOnIsleme.transform ile birebir aynı mantık).
import ON from '../../assets/klinik_onisleme.json';

export const SINIFLAR = ['ACK', 'BCC', 'MEL', 'NEV', 'SCC', 'SEK'];

export const SINIF_ADLARI = {
  ACK: 'Aktinik keratoz', BCC: 'Bazal hücreli karsinom', MEL: 'Melanom',
  NEV: 'Nevüs (ben)', SCC: 'Skuamöz hücreli karsinom', SEK: 'Seboreik keratoz',
};

export const BOLGELER = [
  ['FACE', 'Yüz'], ['NOSE', 'Burun'], ['LIP', 'Dudak'], ['EAR', 'Kulak'], ['SCALP', 'Saçlı deri'], ['NECK', 'Boyun'],
  ['CHEST', 'Göğüs'], ['ABDOMEN', 'Karın'], ['BACK', 'Sırt'], ['ARM', 'Kol'], ['FOREARM', 'Ön kol'], ['HAND', 'El'],
  ['THIGH', 'Uyluk'], ['FOOT', 'Ayak'],
];
const BOLGE_ADI = Object.fromEntries(BOLGELER);

// uygulamadaki belirti anahtarı -> modelin sütun adı
export const BELIRTILER = [
  ['kasinti', 'itch', 'Kaşıntı'],
  ['buyume', 'grew', 'Büyüme'],
  ['agri', 'hurt', 'Ağrı'],
  ['degisim', 'changed', 'Şekil/renk değişimi'],
  ['kanama', 'bleed', 'Kanama'],
  ['kabarik', 'elevation', 'Kabarıklık'],
];

function sayi(v) {
  if (v === null || v === undefined || v === '') return null;
  const f = Number(v);
  return Number.isFinite(f) ? f : null;
}

// True/False/null ya da metni, eğitimdeki kategori yazımına (TRUE / FALSE / Unknown ...) çevirir.
function kategoriDegeri(deger, kategoriler) {
  let adaylar;
  if (deger === null || deger === undefined) adaylar = ['unknown', 'unk', 'nan', 'none', ''];
  else if (deger === true) adaylar = ['true', '1', 'yes'];
  else if (deger === false) adaylar = ['false', '0', 'no'];
  else adaylar = [String(deger).toLowerCase()];
  for (const k of kategoriler) if (adaylar.includes(String(k).toLowerCase())) return k;
  return null; // eğitimde yok: tüm one-hot sütunları 0 kalır
}

// ozellik: {age, gender, region, itch, grew, ...}  ->  Float32Array(88)
export function klinikVektor(ozellik) {
  const parca = [];
  for (const c of ON.sayisal) {
    const v = sayi(ozellik[c]);
    parca.push(((v === null ? ON.medyan[c] : v) - ON.ort[c]) / ON.std[c]);
  }
  for (const c of ON.sayisal) parca.push(sayi(ozellik[c]) === null ? 1 : 0);
  for (const c of ON.kategorik) {
    const secilen = kategoriDegeri(ozellik[c], ON.kategori[c]);
    for (const k of ON.kategori[c]) parca.push(k === secilen ? 1 : 0);
  }
  return Float32Array.from(parca);
}

// Uygulamadaki bilgiler -> modelin klinik sütunları. Bilinmeyenler null (=Unknown) kalır.
//  yas: sayı | null,  cinsiyet: 'female' | 'male' | null,  bolge: 'FACE' ...,  belirtiler: {kasinti: true/false/null ...}
export function klinikOzellikler({ yas, cinsiyet, bolge, belirtiler }) {
  const oz = {};
  const y = sayi(yas);
  if (y !== null) oz.age = y;
  oz.gender = cinsiyet === 'female' || cinsiyet === 'male' ? cinsiyet : null;
  for (const [anahtar, sutun] of BELIRTILER) oz[sutun] = (belirtiler || {})[anahtar] ?? null;
  if (bolge && BOLGE_ADI[String(bolge).toUpperCase()]) oz.region = String(bolge).toUpperCase();
  return oz;
}

// Sonuç ekranında "kullanılan bilgiler" listesi (backend'deki ile aynı biçim)
export function kullanilanBilgiler(oz) {
  const l = [];
  for (const [, sutun, ad] of BELIRTILER) {
    if (oz[sutun] !== null && oz[sutun] !== undefined) l.push(`${ad.toLowerCase()} ${oz[sutun] ? 'var' : 'yok'}`);
  }
  if (oz.region) l.push(`bölge: ${BOLGE_ADI[oz.region].toLowerCase()}`);
  return l;
}
