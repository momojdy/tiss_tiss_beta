import { registerRootComponent } from 'expo';

if (__DEV__ && process.env.EXPO_PUBLIC_WANTISS_PROFILE_COMPARISON_PREVIEW === '1') {
  const ProfileComparisonPreview = require('./src/screens/Main/profilePreview/ProfileComparisonPreview').default;
  registerRootComponent(ProfileComparisonPreview);
} else {
  const { wrapRoot } = require('./src/lib/sentry');
  require('./src/features/Goodies/goodiesCourierBackgroundLocation');
  const App = require('./App').default;
  registerRootComponent(wrapRoot(App));
}
