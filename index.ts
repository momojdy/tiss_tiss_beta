import { registerRootComponent } from 'expo';
import { wrapRoot } from './src/lib/sentry';
import './src/features/Goodies/goodiesCourierBackgroundLocation';
import App from './App';

registerRootComponent(wrapRoot(App));
