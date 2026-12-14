import { api } from './api';

const ADLAR = { ACK: 'Aktinik keratoz', BCC: 'Bazal hücreli karsinom', MEL: 'Melanom', NEV: 'Nevüs (ben)', SCC: 'Skuamöz hücreli karsinom', SEK: 'Seboreik keratoz' };
const BILGI = {
  ACK: 'Aktinik keratoz, uzun süreli güneş hasarıyla oluşan pürüzlü, kepekli lekelerdir. Bazıları zamanla cilt kanserine dönüşebildiği için dermatolog kontrolü önerilir.',
  BCC: 'Bazal hücreli karsinom, en sık görülen cilt kanseri türüdür. Genellikle yavaş büyür ve nadiren yayılır, ancak tedavi edilmezse çevre dokuya zarar verebilir; erken muayene önemlidir.',
  MEL: 'Melanom, pigment hücrelerinden gelişen ve diğer cilt kanserlerine göre daha tehlikeli olabilen bir türdür. Erken fark edilirse tedavi şansı yüksektir; bu yüzden gecikmeden dermatolog muayenesi gerekir.',
  NEV: 'Nevüs, yani ben, genellikle iyi huyludur. Yine de boyutu, rengi ya da şekli değişirse, kanarsa veya kaşınırsa bir dermatoloğa gösterilmelidir.',
  SCC: 'Skuamöz hücreli karsinom, sık görülen bir cilt kanseri türüdür. Zamanla büyüyebilir ve yayılabilir; bu nedenle dermatolog muayenesi gecikmeden yapılmalıdır.',
  SEK: 'Seboreik keratoz, yaşla birlikte sık görülen, iyi huylu, yüzeye yapışmış gibi duran lekelerdir. Hızla değişirse, kanarsa ya da şüphe duyarsanız dermatoloğa gösterin.',
};
export const UYARI = 'Bu açıklama tanı değildir; yalnızca bir ön değerlendirmedir. Kesin tanı için mutlaka bir dermatoloğa başvurun.';

// Sunucuya yalnızca gerekli alanlar gönderilir (ısı haritası vb. gönderilmez).
const govde = (sonuc) => {
  const t = sonuc.tahmin;
  return {
    tahmin: { sinif: t.sinif, sinif_adi: t.sinif_adi, olasilik: t.olasilik, dagilim: t.dagilim || {}, kullanilan_bilgiler: t.kullanilan_bilgiler || [] },
    metin: (sonuc.metin || '').slice(0, 5000),
    bolge: sonuc.bolge || null,
  };
};

// İnternet/LLM yokken telefonda üretilen sabit açıklama (Python'daki şablonla aynı mantık).
export function yerelAciklama(t) {
  const sirali = Object.entries(t.dagilim || {}).sort((a, b) => b[1] - a[1]);
  const diger = sirali.slice(1, 3).map(([k, v]) => `${ADLAR[k] || k} %${Math.round(v * 100)}`).join(', ');
  const p = [`Model bu fotoğrafı en olası olarak ${t.sinif_adi} şeklinde değerlendirdi (%${Math.round(t.olasilik * 100)}).`];
  if (diger) p.push(`Diğer olası sonuçlar: ${diger}.`);
  p.push(BILGI[t.sinif] || '');
  if (t.kullanilan_bilgiler && t.kullanilan_bilgiler.length) p.push(`Değerlendirmede şu bilgiler kullanıldı: ${t.kullanilan_bilgiler.join(', ')}.`);
  p.push(['MEL', 'SCC', 'BCC'].includes(t.sinif)
    ? 'Bu nedenle en kısa sürede bir dermatoloğa başvurmanız önerilir.'
    : 'Lezyonda değişiklik fark ederseniz ya da endişeleniyorsanız bir dermatoloğa başvurun.');
  return p.filter(Boolean).join(' ');
}

// {yanit, kaynak: 'llm' | 'sablon' | 'cihaz'}
export async function aciklamaIste(sonuc) {
  try {
    const r = await api('/api/aciklama', { method: 'POST', body: govde(sonuc) });
    return { yanit: r.yanit, kaynak: r.kaynak };
  } catch (e) {
    if (e.status === 401) throw e;
    return { yanit: yerelAciklama(sonuc.tahmin), kaynak: 'cihaz' };
  }
}
