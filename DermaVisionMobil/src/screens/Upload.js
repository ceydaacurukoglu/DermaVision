import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Keyboard, Platform, Pressable, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { IsiHaritasi } from '../IsiHaritasi';
import { UYARI, aciklamaIste } from '../yz';
import { belirtileriCikar } from '../offline/belirti';
import { BOLGELER } from '../offline/onisleme';
import { yerelTahmin } from '../offline/tahmin';
import { modelCinsiyet, okuProfil, yasHesapla } from '../profil';
import { Brand, Btn, Check, ErrText, H1, Link, Note, Screen, Sub, useTheme } from '../ui';

const MAX = 10 * 1024 * 1024;

export function Upload({ onLogout, onDone, onExpired }) {
  const c = useTheme();
  const [asset, setAsset] = useState(null);
  const [consent, setConsent] = useState(false);
  const [info, setInfo] = useState('');
  const [bolge, setBolge] = useState(null);
  const [yas, setYas] = useState(null);           // profilden gelir, ekranda gösterilmez
  const [cinsiyet, setCinsiyet] = useState(null);  // 'female' | 'male' | null
  const [durum, setDurum] = useState('');
  const [kb, setKb] = useState(0);                 // klavye yüksekliği (Android)
  const scrollRef = useRef(null);
  const kartY = useRef(0);
  const kutuY = useRef(0);

  // Metin yazarken kutu klavyenin altında kalmasın: klavye açılınca kutuya kaydır.
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', (e) => setKb(e.endCoordinates?.height || 0));
    const b = Keyboard.addListener('keyboardDidHide', () => setKb(0));
    return () => { a.remove(); b.remove(); };
  }, []);
  const kutuyaKaydir = () => setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, kartY.current + kutuY.current - 140), animated: true }), 350);

  // Yaş ve cinsiyet profilden alınır (telefonda saklı olduğu için internet olmadan da çalışır); ekranda gösterilmez.
  useEffect(() => {
    okuProfil().then((p) => {
      if (!p) return;
      const y = yasHesapla(p.dogum_tarihi);
      setYas(y);
      setCinsiyet(modelCinsiyet(p.cinsiyet));
    });
  }, []);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const sec = async (kaynak) => {
    setErr('');
    let r;
    try {
      if (kaynak === 'kamera') {
        const izin = await ImagePicker.requestCameraPermissionsAsync();
        if (!izin.granted) { setErr('Kamera izni verilmedi. Ayarlardan izin verin ya da Galeri ile fotoğraf seçin.'); return; }
        r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7, base64: true });
      } else {
        r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, base64: true });
      }
    } catch (e) {
      setErr('Fotoğraf seçilemedi.');
      return;
    }
    if (r.canceled) return;
    const a = r.assets[0];
    const mime = a.mimeType || 'image/jpeg';
    if (!/^image\/(jpeg|png)$/.test(mime)) { setErr('Lütfen JPG veya PNG biçiminde bir fotoğraf seçin.'); return; }
    if (a.fileSize && a.fileSize > MAX) { setErr('Dosya 10 MB sınırını aşıyor. Daha küçük bir fotoğraf seçin.'); return; }
    setAsset({ ...a, mimeType: mime, kaynak: kaynak === 'kamera' ? 'kamera' : 'galeri' });
  };

  const gonder = async () => {
    setBusy(true);
    setErr('');
    setDurum('');
    if (!asset.base64) {
      setBusy(false);
      setErr('Fotoğraf okunamadı. Lütfen fotoğrafı yeniden seçin.');
      return;
    }
    const metin = info.trim().slice(0, 5000);
    const belirtiler = belirtileriCikar(metin); // metinden: kaşıntı var/yok, ...
    const govde = { dosya_base64: asset.base64, mime: asset.mimeType, onay: true, bilgi: metin, gorsel_kaynak: asset.kaynak || 'galeri', bolge };

    // 1) Cihaz içi model (internet gerekmez)
    let tahmin = null;
    try {
      setDurum('Cihazdaki model çalışıyor...');
      tahmin = await yerelTahmin({ uri: asset.uri, yas, cinsiyet, bolge, belirtiler });
    } catch (e) {
      console.log('[yerel tahmin kullanılamadı]', e?.message || e);
    }
    if (tahmin) {
      onDone(asset, { tahmin, metin, bolge });
      api('/api/gorseller/json', { method: 'POST', body: govde }).catch(() => {}); // internet varsa kayıt için sunucuya da gönder
      setBusy(false);
      return;
    }

    // 2) Yedek: cihaz modeli yoksa (ör. Expo Go) sunucu modeli
    try {
      setDurum('Sunucudaki model çalışıyor...');
      const sonuc = await api('/api/gorseller/json', { method: 'POST', body: govde });
      onDone(asset, { ...sonuc, metin, bolge });
    } catch (x) {
      if (x.status === 401) onExpired();
      else setErr(x.message || 'Değerlendirme yapılamadı. Tekrar deneyin.');
    } finally {
      setBusy(false);
      setDurum('');
    }
  };

  const tip = (icon, b, s) => (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginBottom: 10 }}>
      <Ionicons name={icon} size={20} color={c.blue} style={{ marginTop: 2 }} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: c.ink }}>{b}</Text>
        <Text style={{ fontSize: 13, color: c.mute }}>{s}</Text>
      </View>
    </View>
  );
  const kart = { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 16, marginBottom: 16 };

  return (
    <Screen menu scrollRef={scrollRef}>
      <Brand right={<Link onPress={onLogout}>Çıkış yap</Link>} />
      <Text style={{ color: c.blue, fontSize: 11, fontWeight: '700', letterSpacing: 0.5, marginBottom: 4 }}>FOTOĞRAF İLE ÖN DEĞERLENDİRME</Text>
      <H1>Cildinize birlikte bakalım</H1>
      <Sub>İncelemek istediğiniz cilt bölgesinin net bir fotoğrafını ekleyin.</Sub>

      <View style={{ borderWidth: 1.5, borderStyle: asset ? 'solid' : 'dashed', borderColor: c.blue, backgroundColor: c.tint, borderRadius: 16, minHeight: 170, alignItems: 'center', justifyContent: 'center', padding: asset ? 10 : 18, marginBottom: 12, overflow: 'hidden' }}>
        {asset ? (
          <Image source={{ uri: asset.uri }} style={{ width: '100%', height: 280, borderRadius: 10 }} resizeMode="cover" accessibilityLabel="Seçilen cilt fotoğrafı" />
        ) : (
          <>
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
              <Ionicons name="scan-outline" size={22} color={c.blue} />
            </View>
            <Text style={{ fontSize: 15, fontWeight: '700', color: c.ink }}>Bir cilt fotoğrafı ekleyin</Text>
            <Text style={{ fontSize: 12.5, color: c.mute }}>JPG veya PNG · En fazla 10 MB</Text>
          </>
        )}
      </View>
      {asset ? <Text style={{ fontSize: 12.5, color: c.mute, textAlign: 'center', marginBottom: 10 }}>{asset.fileName || 'fotoğraf'}{asset.fileSize ? ` · ${(asset.fileSize / 1048576).toFixed(1)} MB` : ''}</Text> : null}

      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
        <Btn style={{ flex: 1 }} title="Kamera" icon="camera-outline" onPress={() => sec('kamera')} />
        <Btn style={{ flex: 1 }} variant="o" title="Galeri" icon="image-outline" onPress={() => sec('galeri')} />
      </View>

      <View style={kart}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: c.ink, marginBottom: 10 }}>İyi bir fotoğraf için</Text>
        {tip('sunny-outline', 'Doğal ışık kullanın', 'Flaş ve filtre kullanmayın.')}
        {tip('scan-outline', 'Net ve yakından çekin', 'Cilt bölgesi kadrajın ortasında olsun.')}
        {tip('resize-outline', 'Ölçeği görünür kılın', 'Yanına bir cetvel yerleştirebilirsiniz.')}
      </View>

      <Check checked={consent} onChange={setConsent} style={{ marginBottom: 20 }}>
        Fotoğrafımın ön değerlendirme amacıyla işlenmesine onay veriyorum. <Text style={{ fontWeight: '700' }}>Aydınlatma metni</Text>
        {'\n\n'}Yüzünüzü veya kimlik bilgilerinizi kadraja almayın.
      </Check>

      <View style={[kart, { marginBottom: 16 }]}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: c.ink, marginBottom: 6 }}>Lezyon vücudunuzun neresinde?</Text>
        <Text style={{ fontSize: 12.5, color: c.mute, marginBottom: 12 }}>İsteğe bağlı; seçerseniz değerlendirme daha isabetli olur.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {BOLGELER.map(([kod, ad]) => {
            const on = bolge === kod;
            return (
              <Pressable key={kod} onPress={() => setBolge(on ? null : kod)} accessibilityRole="button" accessibilityState={{ selected: on }}
                style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: on ? c.blue : c.line, backgroundColor: on ? c.tint : c.card }}>
                <Text style={{ fontSize: 13, fontWeight: on ? '700' : '500', color: on ? c.blue : c.ink }}>{ad}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[kart, { marginBottom: 20 }]} onLayout={(e) => { kartY.current = e.nativeEvent.layout.y; }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: c.ink, marginBottom: 6 }}>Lezyon Hakkında</Text>
        <Text style={{ fontSize: 12.5, color: c.mute, marginBottom: 12 }}>Aşağıdaki soruları fotoğrafınızla birlikte yanıtlayarak ön değerlendirmenin daha doğru yapılmasına yardımcı olabilirsiniz.</Text>
        <Text style={{ fontSize: 12.5, fontWeight: '600', color: c.ink, marginBottom: 8, lineHeight: 18 }}>
          Lezyonun durumu ve geçmişi nedir? (Kaşıntı, büyüme, ağrı, şekil/renk/yapı değişimi, kanama veya kabarıklık var mı? Kendinizde veya ailenizde cilt kanseri öyküsü var mı?)
        </Text>
        <TextInput
          value={info}
          onChangeText={setInfo}
          onFocus={kutuyaKaydir}
          onLayout={(e) => { kutuY.current = e.nativeEvent.layout.y; }}
          multiline
          textAlignVertical="top"
          placeholder="Bilgileri buraya yazın..."
          placeholderTextColor={c.mute}
          maxLength={5000}
          style={{ minHeight: 110, maxHeight: 150, borderWidth: 1, borderColor: c.line, borderRadius: 10, padding: 12, fontSize: 14, color: c.ink, backgroundColor: c.bg }}
        />
      </View>

      <ErrText style={{ textAlign: 'center' }}>{err}</ErrText>
      {durum ? <Text style={{ fontSize: 12.5, color: c.mute, textAlign: 'center', marginBottom: 8 }}>{durum}</Text> : null}
      <Btn title="Değerlendirmeyi gör" onPress={gonder} loading={busy} disabled={!(asset && consent)} />
      {Platform.OS === 'android' && kb > 0 ? <View style={{ height: kb }} /> : null}
    </Screen>
  );
}

const RENK = { MEL: '#B3261E', SCC: '#B3261E', BCC: '#C26A00', ACK: '#C26A00', NEV: '#1D7A4D', SEK: '#1D7A4D' };
const SINIF_ADI = {
  ACK: 'Aktinik keratoz', BCC: 'Bazal hücreli karsinom', MEL: 'Melanom',
  NEV: 'Nevüs (ben)', SCC: 'Skuamöz hücreli karsinom', SEK: 'Seboreik keratoz',
};

export function Done({ photo, sonuc, onAgain, onExpired }) {
  const c = useTheme();
  const t = sonuc && sonuc.tahmin;
  const [ack, setAck] = useState(null); // {yanit, kaynak}
  useEffect(() => {
    let iptal = false;
    if (!t) return undefined;
    aciklamaIste(sonuc).then((r) => { if (!iptal) setAck(r); }).catch((e) => { if (e.status === 401 && !iptal) onExpired?.(); });
    return () => { iptal = true; };
  }, [sonuc]);
  const oran = photo && photo.width && photo.height ? Math.min(1.8, Math.max(0.6, photo.width / photo.height)) : 1;
  const yuzde = (v) => `%${Math.round(v * 100)}`;
  const kart = { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 16, marginBottom: 16, alignSelf: 'stretch' };

  return (
    <Screen menu>
      <Brand />
      <View style={{ alignItems: 'center' }}>
        <H1>{t ? 'Ön değerlendirme sonucu' : 'Fotoğrafınız yüklendi'}</H1>
        {photo && t && t.isi ? (
          <IsiHaritasi uri={photo.uri} isi={t.isi} oran={oran} />
        ) : photo ? <Image source={{ uri: photo.uri }} style={{ width: '100%', height: 240, borderRadius: 14, marginBottom: 16 }} resizeMode="cover" /> : null}

        {t ? (
          <>
            <View style={kart}>
              <Text style={{ fontSize: 12, fontWeight: '700', letterSpacing: 0.5, color: c.mute }}>MODELİN EN OLASI SONUCU</Text>
              <Text style={{ fontSize: 22, fontWeight: '700', color: RENK[t.sinif] || c.ink, marginTop: 4 }}>{t.sinif_adi}</Text>
              <Text style={{ fontSize: 14, color: c.mute, marginTop: 2 }}>Olasılık: {yuzde(t.olasilik)}</Text>
              {t.kaynak === 'cihaz' ? <Text style={{ fontSize: 12, color: c.mute, marginTop: 6 }}>Bu değerlendirme internet gerekmeden telefonunuzda yapıldı.</Text> : null}
              {(t.sinif === 'MEL' || t.sinif === 'SCC' || t.sinif === 'BCC') ? (
                <Text style={{ fontSize: 13, color: c.err, marginTop: 10, lineHeight: 19 }}>
                  Bu sonuç ciddi bir cilt lezyonu olasılığına işaret edebilir. Lütfen en kısa sürede bir dermatoloğa başvurun.
                </Text>
              ) : null}
            </View>

            <View style={kart}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <Ionicons name="sparkles-outline" size={17} color={c.blue} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: c.ink }}>Yapay zekâ açıklaması</Text>
              </View>
              {ack ? (
                <>
                  <Text style={{ fontSize: 14, color: c.ink, lineHeight: 21 }}>{ack.yanit}</Text>
                  <Text style={{ fontSize: 11.5, color: c.mute, marginTop: 8 }}>
                    {ack.kaynak === 'llm' ? 'Yerel dil modeliyle üretildi.' : ack.kaynak === 'cihaz' ? 'Sunucuya ulaşılamadığı için hazır açıklama gösteriliyor.' : 'Dil modeli kapalı olduğu için hazır açıklama gösteriliyor.'}
                  </Text>
                </>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <ActivityIndicator color={c.blue} />
                  <Text style={{ fontSize: 13, color: c.mute }}>Açıklama hazırlanıyor…</Text>
                </View>
              )}
            </View>

            <View style={kart}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: c.ink, marginBottom: 10 }}>Tüm olasılıklar</Text>
              {Object.entries(t.dagilim).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
                <View key={k} style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ fontSize: 13, color: c.ink }}>{SINIF_ADI[k] || k}</Text>
                    <Text style={{ fontSize: 13, color: c.mute }}>{yuzde(v)}</Text>
                  </View>
                  <View style={{ height: 6, borderRadius: 3, backgroundColor: c.tint }}>
                    <View style={{ height: 6, borderRadius: 3, width: `${Math.max(2, Math.round(v * 100))}%`, backgroundColor: RENK[k] || c.blue }} />
                  </View>
                </View>
              ))}
            </View>

            <View style={kart}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: c.ink, marginBottom: 6 }}>Değerlendirmede kullanılan bilgiler</Text>
              <Text style={{ fontSize: 13, color: c.mute, lineHeight: 19 }}>
                Fotoğraf{t.kullanilan_bilgiler && t.kullanilan_bilgiler.length ? ', ' + t.kullanilan_bilgiler.join(', ') : ''}.
                {'\n'}Ne kadar çok bilgi girerseniz sonuç o kadar güvenilir olur.
              </Text>
            </View>
          </>
        ) : (
          <Sub style={{ textAlign: 'center' }}>Fotoğrafınız kaydedildi. Yapay zekâ değerlendirmesi şu an kullanılamıyor; lütfen daha sonra tekrar deneyin.</Sub>
        )}

        <Btn title="Yeni fotoğraf ekle" onPress={onAgain} style={{ alignSelf: 'stretch' }} />
        <Note>Bu sonuç tanı değildir; yalnızca ön değerlendirmedir. Kesin tanı için mutlaka bir dermatoloğa başvurun.</Note>
      </View>
    </Screen>
  );
}
