import { registerRootComponent } from 'expo';
import App from './App';
// Register the place-recall background task at bundle scope so the
// geofencing runtime can find it even when no screen is mounted.
import './src/features/places';

registerRootComponent(App);
