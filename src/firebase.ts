import { Platform } from 'react-native';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, initializeAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Firebase proje ayarları.
 * Firebase Console → Proje ayarları → "Uygulamalarınız" → Web uygulaması ekle
 * bölümünde görünen değerleri buraya (ya da .env dosyasına) yapıştırın.
 * Bu değerler gizli değildir; güvenliği firestore.rules dosyası sağlar.
 */
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? 'BURAYA_API_KEY',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? 'proje-adi.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? 'proje-adi',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? 'proje-adi.appspot.com',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_SENDER_ID ?? '000000000000',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '1:000000000000:web:0000000000',
};

export const configured = !firebaseConfig.apiKey.startsWith('BURAYA') || process.env.EXPO_PUBLIC_USE_EMULATOR === '1';

const app = getApps()[0] ?? initializeApp(firebaseConfig);

function makeAuth(): Auth {
  if (Platform.OS === 'web') return getAuth(app);
  try {
    // React Native build of @firebase/auth exposes getReactNativePersistence (Metro picks it up).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getReactNativePersistence } = require('@firebase/auth') as {
      getReactNativePersistence: (s: typeof AsyncStorage) => any;
    };
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    return getAuth(app);
  }
}

export const auth = makeAuth();
export const db = getFirestore(app);

// Geliştirme/test için yerel Firebase emülatörü (EXPO_PUBLIC_USE_EMULATOR=1 iken).
if (process.env.EXPO_PUBLIC_USE_EMULATOR === '1') {
  const host = process.env.EXPO_PUBLIC_EMULATOR_HOST ?? '127.0.0.1';
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8085);
}
