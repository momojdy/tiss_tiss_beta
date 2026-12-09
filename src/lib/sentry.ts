import * as Sentry from '@sentry/react-native';
import { Platform } from 'react-native';
import appConfig from '../../app.json';

const environment = process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT ?? (__DEV__ ? 'development' : 'production');

Sentry.init({
  dsn: 'https://7f505476bb92484f7315a7c1f1b468e4@o4512570391330816.ingest.us.sentry.io/4512570405748736',
  environment,
  release: Platform.OS === 'web'
    ? process.env.EXPO_PUBLIC_SENTRY_RELEASE ?? `wantiss-consumer@${appConfig.expo.version}`
    : undefined,
  sendDefaultPii: false,
  tracesSampleRate: environment === 'production' ? 0.1 : 1,
  tracePropagationTargets: [],
  beforeBreadcrumb(breadcrumb) {
    if (['console', 'fetch', 'xhr', 'http'].includes(breadcrumb.category ?? '')) {
      return null;
    }
    return breadcrumb;
  },
});

export const wrapRoot = Sentry.wrap;
