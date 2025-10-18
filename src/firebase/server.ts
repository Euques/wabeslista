import { getApps, initializeApp, App, cert } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';
import 'firebase-admin/storage';
import { config } from 'dotenv';

config();

function initializeAdminApp(): App {
  if (getApps().length) {
    return getApps()[0];
  }
  
  const serviceAccountString = process.env.FIREBASE_CONFIG;
  if (!serviceAccountString) {
    throw new Error("CRITICAL: A variável de ambiente FIREBASE_CONFIG não está definida no seu arquivo .env. Ela deve conter o JSON da sua chave de conta de serviço.");
  }
  
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (!storageBucket) {
      throw new Error("CRITICAL: A variável de ambiente NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET não está definida. Isso é necessário para as operações de armazenamento no servidor.");
  }

  try {
    const serviceAccount = JSON.parse(serviceAccountString);
    const app = initializeApp({
      credential: cert(serviceAccount),
      storageBucket: storageBucket,
    });
    return app;
  } catch (error: any) {
     throw new Error(`Falha ao analisar FIREBASE_CONFIG ou inicializar o Firebase Admin: ${error.message}`);
  }
}

export function getAdminSdks() {
  const app = initializeAdminApp();
  return {
    storage: getStorage(app),
  };
}
