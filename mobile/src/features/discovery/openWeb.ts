import { Alert, Linking } from 'react-native';

import { web } from '../../api';

export async function openWeb(path: '/orders' | '/account' | `/trucks/${number}`) {
  if (!web) {
    Alert.alert('Link unavailable', 'The BiteMap website isn’t configured for this build.');
    return;
  }
  try {
    await Linking.openURL(web + path);
  } catch {
    Alert.alert('Couldn’t open BiteMap', 'Please check your browser and try again.');
  }
}
