// Metro ayarı: .tflite model dosyasının uygulamaya gömülebilmesi için asset uzantısı olarak ekleniyor.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('tflite');

module.exports = config;
