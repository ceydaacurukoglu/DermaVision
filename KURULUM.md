# DermaVision mobil — kurulum

## Klasör yerleşimi
- `backend/main.py`  -> projenizdeki backend/main.py dosyasının yerine koyun (static/ klasörünü silmeyin)
- `mobil/`           -> yeni Expo projesinin içine kopyalanacak dosyalar (App.js, src/, app.json)

## 1) Backend
    cd backend
    uvicorn main:app --host 0.0.0.0 --port 8000

## 2) Android Studio -> Device Manager -> emülatörü başlatın

## 3) Emülatörün localhost'unu bilgisayara bağlayın (emülatör her açıldığında tekrarlayın)
    adb reverse tcp:8000 tcp:8000
(adb: %LOCALAPPDATA%\Android\Sdk\platform-tools)

## 4) Expo projesi
    npx create-expo-app@latest DermaVisionMobil --template blank
    cd DermaVisionMobil
    npx expo install expo-image-picker expo-secure-store expo-web-browser expo-linking expo-status-bar react-native-svg react-native-safe-area-context @react-native-community/datetimepicker @expo/vector-icons

mobil/ içindeki App.js, src/ ve app.json dosyalarını bu projenin üzerine kopyalayın.

## 5) Çalıştır
    npx expo start
Terminalde `a` tuşuna basın.

## Notlar
- Gerçek telefon + USB: aynı adımlar çalışır (adb reverse).
- Gerçek telefon + Wi-Fi: src/api.js içindeki BASE_URL'yi bilgisayarın IP'siyle değiştirin
  ve .env içinde DERMA_BASE_URL'yi de aynı adrese çekin (Google girişi için Google Console'a
  http://localhost dışı adres eklenemez; Wi-Fi'de Google girişi çalışmaz, USB kullanın).
- Etkinleştirme / şifre sıfırlama e-postalarındaki bağlantılar web sayfasını açar (static/index.html).
- Yayında: HTTPS kullanın, BASE_URL'yi güncelleyin.
