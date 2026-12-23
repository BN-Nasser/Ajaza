import AsyncStorage from '@react-native-async-storage/async-storage';
import { Store } from './store.ts';

export const store = new Store(AsyncStorage);
