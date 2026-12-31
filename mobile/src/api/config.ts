import { z } from 'zod';

export type ApiSettings = {
  platform: string;
  development: boolean;
  environment?: string;
  url?: string;
};

// An invalid release must never fall back to a developer machine or sample data.
export function apiOrigin({ platform, development, environment, url }: ApiSettings) {
  const env = environment ?? (development ? 'development' : 'production');
  const local = env === 'development' && development;
  if (!local && env !== 'staging' && env !== 'production') return null;

  const host = platform === 'android' ? '10.0.2.2' : '127.0.0.1';
  const value = url?.trim() ?? (local ? `http://${host}:8080` : '');
  // Allow a bare origin only, never credentials, paths, query strings or fragments.
  const match = /^(https?):\/\/([a-z0-9.-]+)(?::(\d{1,5}))?\/?$/i.exec(value);
  if (!match) return null;
  const [, protocol, hostname, port] = match;
  if (port && (Number(port) === 0 || Number(port) > 65535)) return null;
  const simulator = ['127.0.0.1', 'localhost', '10.0.2.2'].includes(hostname.toLowerCase());
  if (simulator) return local ? value.replace(/\/$/, '') : null;
  if (protocol.toLowerCase() !== 'https' || !hostname.includes('.') ||
      !/[a-z]$/i.test(hostname) || !z.hostname().safeParse(hostname).success) {
    return null;
  }
  return value.replace(/\/$/, '');
}

export function webOrigin(settings: ApiSettings, url?: string) {
  if (url !== undefined) return apiOrigin({ ...settings, url });
  const api = apiOrigin(settings);
  // Only the local simulator uses the Vite development port.
  if (!api || !settings.development ||
      !/^https?:\/\/(127\.0\.0\.1|localhost|10\.0\.2\.2)(:\d+)?$/i.test(api)) return null;
  return api.replace(/(:\d+)?$/, ':5173');
}
