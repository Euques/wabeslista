
import { getApps, initializeApp, App, cert } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';
import { config } from 'dotenv';

// Variável para armazenar a instância do app e evitar reinicialização
let adminApp: App | null = null;

function initializeAdminApp(): App {
  // Se já foi inicializado, apenas retorne a instância
  if (adminApp) {
    return adminApp;
  }

  // Carrega as variáveis de ambiente do arquivo .env
  config();

  const serviceAccountString = process.env.FIREBASE_CONFIG;
  if (!serviceAccountString) {
    throw new Error("CRITICAL: A variável de ambiente FIREBASE_CONFIG não está definida no seu arquivo .env. Ela deve conter o JSON da sua chave de conta de serviço.");
  }
  
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (!storageBucket) {
      throw new Error("CRITICAL: A variável de ambiente NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET não está definida. Isso é necessário para as operações de armazenamento no servidor.");
  }

  // Evita reinicializar o app se já existir uma instância (HMR do Next.js)
  if (getApps().length) {
    adminApp = getApps()[0];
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
