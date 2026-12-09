// NOTE: This is a server-only file. It is not intended to be used in client-side code.
import { getApps, initializeApp, App, cert } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { firebaseConfig } from '@/firebase/config';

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
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || firebaseConfig.storageBucket;

  // Sem a chave da conta de serviço: usa a conta do próprio servidor (Firebase App Hosting)
  if (!serviceAccountString) {
    adminApp = initializeApp({ projectId: firebaseConfig.projectId, storageBucket });
    return adminApp;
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
