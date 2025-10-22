// NOTE: This is a server-only file. It is not intended to be used in client-side code.
import { getApps, initializeApp, App, cert } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

// Variável para armazenar a instância do app e evitar reinicialização
let adminApp: App | null = null;

export function getAdminApp(): App {
  // Se já foi inicializado, apenas retorne a instância
  if (adminApp) {
    return adminApp;
  }

  // Evita reinicializar o app se já existir uma instância (HMR do Next.js)
  if (getApps().length) {
    adminApp = getApps()[0];
    return adminApp;
  }
  
  const serviceAccountString = process.env.FIREBASE_CONFIG_PRIVATE;

  if (!serviceAccountString) {
    throw new Error("A variável de ambiente FIREBASE_CONFIG_PRIVATE não está definida.");
  }
  
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (!storageBucket) {
      throw new Error("CRITICAL: A variável de ambiente NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET não está definida no seu arquivo .env.");
  }
  
  try {
    const serviceAccount = JSON.parse(serviceAccountString);
    
    adminApp = initializeApp({
      credential: cert(serviceAccount),
      storageBucket: storageBucket,
    });
    
    return adminApp;
  } catch (error: any) {
     throw new Error(`Falha ao analisar FIREBASE_CONFIG_PRIVATE ou inicializar o Firebase Admin: ${error.message}`);
  }
}

// Esta função fornece os SDKs inicializados para uso no lado do servidor.
export function getAdminSdks() {
  const app = getAdminApp();
  return {
    storage: getStorage(app),
    auth: getAuth(app),
    firestore: getFirestore(app)
  };
}
