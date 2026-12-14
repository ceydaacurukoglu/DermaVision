// Kullanıcının serbest metninden (kaşıntı var/yok, aile geçmişi...) belirtileri çıkarır.
// backend/main.py içindeki _belirtileri_cikar() fonksiyonunun birebir JavaScript karşılığıdır:
// telefon internetsiz de olsa metinden aynı sonuç elde edilir.
// Sonuç: {kasinti, buyume, agri, degisim, kanama, kabarik, aile_gecmisi} değerleri true / false / null.

export const ALANLAR = ['kasinti', 'buyume', 'agri', 'degisim', 'kanama', 'kabarik', 'aile_gecmisi'];

const TR = { 'ı': 'i', 'İ': 'i', 'I': 'i', 'ş': 's', 'Ş': 's', 'ğ': 'g', 'Ğ': 'g', 'ü': 'u', 'Ü': 'u', 'ö': 'o', 'Ö': 'o', 'ç': 'c', 'Ç': 'c' };

function normalize(metin) {
  let s = '';
  for (const ch of String(metin)) s += TR[ch] ?? ch;
  return s.toLowerCase();
}

// Fiil olumsuzluk ekleri: kasinmiyor, buyumedi, kabarmamis, kanamayan, kasinmaz ...
const OLUMSUZ_EK = /(?:m[iu]yor(?:um)?|m[iu]yo|m[ae]di(?:m)?|m[ae]mis|m[ae]yan|m[ae]z)$/;

const YOK = new Set(['yok', 'yoktur', 'degil', 'olmadi', 'olmuyor', 'olmamis', 'bulunmuyor', 'hayir']);
const VAR = new Set(['var', 'vardir', 'vardi', 'mevcut', 'oluyor', 'oldu', 'olmus', 'basladi', 'evet',
  'gecirdi', 'gecirmis', 'gecirdiler', 'teshis', 'tedavi']);
const AYIRAC = new Set(['ama', 'fakat', 'ancak', 'lakin']);

const AKRABA = ['aile', 'anne', 'baba', 'kardes', 'dede', 'nine', 'teyze', 'dayi', 'amca', 'akraba'];
const HASTALIK = ['kanser', 'melanom', 'karsinom', 'tumor', 'lenfoma'];

const basliyor = (tok, onekler) => onekler.some((o) => tok.startsWith(o));

function alan(tok) {
  if (tok.startsWith('kasin')) return 'kasinti';
  if ((tok.startsWith('buyu') && !tok.startsWith('buyuk')) || basliyor(tok, ['irile', 'genisle'])) return 'buyume';
  if (basliyor(tok, ['agri', 'sizla', 'aciyor', 'acisi']) || tok === 'aci') return 'agri';
  if (tok.startsWith('degis')) return 'degisim';
  if (basliyor(tok, ['kanam', 'kanad', 'kaniy', 'kanay', 'kanli', 'kanl']) || tok === 'kan') return 'kanama';
  if (basliyor(tok, ['kabar', 'sisk', 'sism', 'yukselt']) || tok === 'sis') return 'kabarik';
  if (basliyor(tok, AKRABA)) return 'aile_gecmisi';
  return null;
}

export function belirtileriCikar(metin) {
  const sonuc = {};
  for (const a of ALANLAR) sonuc[a] = null;
  const kesin = new Set(); // var/yok sözcüğüyle belirlenenler; sonradan "varsayılan"la ezilmez

  for (const cumle of normalize(metin).split(/[.!?;\n]+|,/)) {
    let bekleyen = [];
    let hastalikGecti = false;

    // var/yok gelmeden biten bölüm: belirti anıldığı için "var" say.
    const bitir = () => {
      for (const a of bekleyen) {
        if (kesin.has(a)) continue;
        if (a === 'aile_gecmisi') {
          if (hastalikGecti) sonuc[a] = true;
        } else {
          sonuc[a] = true;
        }
      }
      bekleyen = [];
    };

    for (const tok of cumle.match(/[a-z0-9]+/g) || []) {
      if (AYIRAC.has(tok)) { bitir(); continue; }
      if (basliyor(tok, HASTALIK)) { hastalikGecti = true; continue; }
      if (YOK.has(tok) || VAR.has(tok)) {
        const deger = VAR.has(tok);
        for (const a of bekleyen) { sonuc[a] = deger; kesin.add(a); }
        bekleyen = [];
        continue;
      }
      const a = alan(tok);
      if (a === null) continue;
      if (a !== 'aile_gecmisi' && OLUMSUZ_EK.test(tok)) {
        sonuc[a] = false; // "kaşınmıyor", "büyümedi" ...
        kesin.add(a);
      } else if (!bekleyen.includes(a)) {
        bekleyen.push(a);
      }
    }
    bitir(); // cümle sonu
  }
  return sonuc;
}
