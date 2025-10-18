import { getApps, initializeApp, cert, App } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import 'firebase-admin/firestore';
import 'firebase-admin/storage';

// This function initializes Firebase for server-side usage.
// It ensures that only one instance of the app is initialized.
function initializeAdminApp(): App {
  if (getApps().length) {
    return getApps()[0];
  }

  // This environment variable is automatically set by App Hosting.
  // It contains the JSON credentials for the service account.
  const credentialJson = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

  if (!storageBucket) {
      console.warn("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET environment variable not set. This is required for Firebase Storage server-side operations.");
  }
  
  if (!credentialJson) {
      console.warn("GOOGLE_APPLICATION_CREDENTIALS environment variable not set. Using default credentials for local development. This may not work for all services.");
      // This will use Application Default Credentials (ADC) if available,
      // which is common in local `gcloud` authenticated environments.
      return initializeApp({ storageBucket });
  }

  try {
    const serviceAccount = JSON.parse(credentialJson);
     const app = initializeApp({
        credential: cert(serviceAccount),
        storageBucket: storageBucket,
    });
    return app;
  } catch (error: any) {
    throw new Error(`Failed to parse service account credentials or initialize app: ${error.message}`);
  }
}

// This function provides the SDKs for server-side usage.
// It's separate to ensure the app is initialized only once.
export function getAdminSdks() {
  const app = initializeAdminApp();
  return {
    firestore: getFirestore(app),
    storage: getStorage(app),
  };
}
