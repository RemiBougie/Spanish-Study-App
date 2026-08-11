import { registerRootComponent } from 'expo';
import { initExecutorch } from 'react-native-executorch';
import { ExpoResourceFetcher } from 'react-native-executorch-expo-resource-fetcher';

import App from './App';

// Must run before any useLLM / model hooks.
initExecutorch({
  resourceFetcher: ExpoResourceFetcher,
});

registerRootComponent(App);
