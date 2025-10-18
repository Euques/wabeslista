
// NOTE: This is a server-only file. It is not intended to be used in client-side code.
import { getApps, initializeApp, App, cert } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';

// Variável para armazenar a instância do app e evitar reinicialização
let adminApp: App | null = null;

function initializeAdminApp(): App {
  // Se já foi inicializado, apenas retorne a instância
  if (adminApp) {
    return adminApp;
  }

  // Evita reinicializar o app se já existir uma instância (HMR do Next.js)
  if (getApps().length) {
    adminApp = getApps()[0];
    return adminApp;
  }
  
  const serviceAccountString = process.env.FIREBASE_CONFIG;
  if (!serviceAccountString) {
    // This is no longer a critical error for the primary upload flow.
    // We can allow the server to initialize without it if only client-side operations are needed.
    console.warn("A variável de ambiente FIREBASE_CONFIG não está definida. Funções de admin do servidor não funcionarão.");
    // We still need to return a valid object, so we'll try to initialize without credentials
    // which works in some GCP environments.
    adminApp = initializeApp();
    return adminApp;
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
     throw new Error(`Falha ao analisar FIREBASE_CONFIG ou inicializar o Firebase Admin: ${error.message}`);
  }
}

// Esta função fornece os SDKs inicializados para uso no lado do servidor.
export function getAdminSdks() {
  const app = initializeAdminApp();
  return {
    storage: getStorage(app),
  };
}
