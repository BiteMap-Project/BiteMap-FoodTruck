// Expo Go supplies its own map configuration. Standalone Android builds need
// a Maps SDK key restricted to the app's package and signing certificate.
export default ({ config }) => {
  const key = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim();
  config.extra = { ...config.extra, androidMapsConfigured: Boolean(key) };
  if (key) {
    config.plugins = [...config.plugins, ['react-native-maps', { androidGoogleMapsApiKey: key }]];
  }
  return config;
};
