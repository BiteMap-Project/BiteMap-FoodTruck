import { Platform } from 'react-native';

import { createPublicApi } from './client';
import { webOrigin } from './config';

const settings = {
  platform: Platform.OS,
  development: __DEV__,
  environment: process.env.EXPO_PUBLIC_APP_ENV,
  url: process.env.EXPO_PUBLIC_API_URL,
};

export const publicApi = createPublicApi(settings);
export const web = webOrigin(settings, process.env.EXPO_PUBLIC_WEB_URL);
