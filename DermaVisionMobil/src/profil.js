// Giriş yapan kullanıcının profilini telefonda saklar (internet yokken yaş/cinsiyet buradan okunur).
import * as SecureStore from 'expo-secure-store';

const ANAHTAR = 'profil';

export async function kaydetProfil(p) {
  try {
    await SecureStore.setItemAsync(ANAHTAR, JSON.stringify(p || {}));
  } catch (e) {}
}
export async function okuProfil() {
  try {
    const s = await SecureStore.getItemAsync(ANAHTAR);
    return s ? JSON.parse(s) : null;
  } catch (e) {
    return null;
  }
}
export async function silProfil() {
  try {
    await SecureStore.deleteItemAsync(ANAHTAR);
  } catch (e) {}
}

// "1990-05-17" -> yaş
export function yasHesapla(dogum) {
  if (!dogum) return null;
  const d = new Date(dogum);
  if (isNaN(d)) return null;
  const b = new Date();
  let y = b.getFullYear() - d.getFullYear();
  if (b.getMonth() < d.getMonth() || (b.getMonth() === d.getMonth() && b.getDate() < d.getDate())) y -= 1;
  return y >= 0 && y < 130 ? y : null;
}

// Sunucudaki cinsiyet kodu -> modelin kullandığı değer
export const modelCinsiyet = (c) => (c === 'kadin' ? 'female' : c === 'erkek' ? 'male' : null);
