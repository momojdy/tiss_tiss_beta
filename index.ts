import { wrapRoot } from './src/lib/sentry';
import './src/features/Goodies/goodiesCourierBackgroundLocation';
import { registerRootComponent } from 'expo';
import App from './App';

registerRootComponent(wrapRoot(App));
