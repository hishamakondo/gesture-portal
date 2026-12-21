/// <reference types="vite/client" />

export interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId?: string;
  measurementId?: string;
}

const localConfigModules = import.meta.glob('../../firebase-applet-config.json', {
  eager: true,
}) as Record<string, { default?: Partial<FirebaseAppletConfig> }>;

function readLocalConfigFile(): Partial<FirebaseAppletConfig> | null {
  const firstEntry = Object.values(localConfigModules)[0];
  const candidate = firstEntry?.default;
  if (candidate && candidate.projectId && candidate.apiKey) {
    return candidate;
  }
  return null;
}

function readEnvConfig(): Partial<FirebaseAppletConfig> | null {
  const rawJson = import.meta.env.VITE_FIREBASE_APPLET_CONFIG_JSON;
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Partial<FirebaseAppletConfig>;
      if (parsed.projectId && parsed.apiKey) {
        return parsed;
      }
    } catch (err) {
      console.warn('Invalid VITE_FIREBASE_APPLET_CONFIG_JSON:', err);
    }
  }

  if (import.meta.env.VITE_FIREBASE_PROJECT_ID && import.meta.env.VITE_FIREBASE_API_KEY) {
    return {
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
      firestoreDatabaseId: import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || '(default)',
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
      measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '',
    };
  }

  return null;
}

const resolved = readEnvConfig() || readLocalConfigFile();

export const hasFirebaseConfig = Boolean(resolved?.projectId && resolved?.apiKey);

export const firebaseConfig: FirebaseAppletConfig = {
  projectId: resolved?.projectId || '',
  appId: resolved?.appId || '',
  apiKey: resolved?.apiKey || '',
  authDomain: resolved?.authDomain || '',
  firestoreDatabaseId: resolved?.firestoreDatabaseId || '(default)',
  storageBucket: resolved?.storageBucket || '',
  messagingSenderId: resolved?.messagingSenderId || '',
  measurementId: resolved?.measurementId || '',
};
