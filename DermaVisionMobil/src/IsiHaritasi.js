import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { isiHucreleri } from './isi';
import { useTheme } from './ui';

const M = 40; // çizim ızgarası (40x40)

// Fotoğrafın üstüne Grad-CAM ısı haritasını çizer. Model görüntüyü kareye sıkıştırarak okuduğu için
// harita, fotoğrafın tamamına doğrusal olarak oturur (en-boy oranı korunur).
export function IsiHaritasi({ uri, isi, oran = 1 }) {
  const c = useTheme();
  const [goster, setGoster] = useState(true);
  const hucreler = useMemo(() => (isi && isi.length ? isiHucreleri(isi, M) : []), [isi]);
  if (!isi || !isi.length) return null;

  return (
    <View style={{ alignSelf: 'stretch', marginBottom: 16 }}>
      <View style={{ width: '100%', aspectRatio: oran, borderRadius: 14, overflow: 'hidden', backgroundColor: c.tint }}>
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="stretch" accessibilityLabel="Cilt fotoğrafı ve ısı haritası" />
        {goster ? (
          <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${M} ${M}`} preserveAspectRatio="none">
            {hucreler.map((h) => (
              <Rect key={h.y * M + h.x} x={h.x} y={h.y} width={1.04} height={1.04} fill={h.renk} fillOpacity={h.opaklik} />
            ))}
          </Svg>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
        <Pressable onPress={() => setGoster((g) => !g)} hitSlop={8} style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: c.blue, backgroundColor: goster ? c.tint : c.card }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: c.blue }}>{goster ? 'Isı haritasını gizle' : 'Isı haritasını göster'}</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontSize: 11, color: c.mute }}>az</Text>
          {['#2a3cff', '#00c8ff', '#7cff6a', '#ffd400', '#ff2a00'].map((k) => (
            <View key={k} style={{ width: 18, height: 8, backgroundColor: k, borderRadius: 2 }} />
          ))}
          <Text style={{ fontSize: 11, color: c.mute }}>çok</Text>
        </View>
      </View>
      <Text style={{ fontSize: 12, color: c.mute, marginTop: 8, lineHeight: 17 }}>
        Kırmızı/sarı alanlar, modelin bu sonuca varırken en çok dikkate aldığı bölgelerdir. Bu bir tanı değildir; lezyonun kendisini ya da sınırını göstermeyebilir.
      </Text>
    </View>
  );
}
