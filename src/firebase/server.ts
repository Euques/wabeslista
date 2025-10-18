import { getApps, initializeApp, App, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import 'firebase-admin/firestore';
import 'firebase-admin/storage';
import { config } from 'dotenv';

// Carrega as variáveis de ambiente do arquivo .env
config();

// Esta função inicializa o Firebase para uso no lado do servidor.
// Garante que apenas uma instância do aplicativo seja inicializada.
function initializeAdminApp(): App {
  // Verifica se o aplicativo já foi inicializado para evitar reinicialização.
  if (getApps().length) {
    return getApps()[0];
  }
  
  const serviceAccountString = process.env.FIREBASE_CONFIG;
  if (!serviceAccountString) {
    throw new Error("CRITICAL: FIREBASE_CONFIG environment variable not set. This should contain the JSON of your service account key.");
  }
  
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (!storageBucket) {
      throw new Error("CRITICAL: NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET environment variable not set. This is required for Firebase Storage server-side operations.");
  }

  try {
    const serviceAccount = JSON.parse(serviceAccountString);
    const app = initializeApp({
      credential: cert(serviceAccount),
      storageBucket: storageBucket,
    });
    return app;
  } catch (error: any) {
     throw new Error(`Failed to parse FIREBASE_CONFIG or initialize Firebase Admin: ${error.message}`);
  }
}

// Esta função fornece os SDKs inicializados para uso no lado do servidor.
export function getAdminSdks() {
  const app = initializeAdminApp();
  return {
    firestore: getFirestore(app),
    storage: getStorage(app),
  };
}
