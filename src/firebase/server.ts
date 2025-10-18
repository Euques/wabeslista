import { getApps, initializeApp, App, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import 'firebase-admin/firestore';
import 'firebase-admin/storage';
import { config } from 'dotenv';

// Load environment variables from .env file
config();

// This function initializes Firebase for server-side usage.
// It ensures that only one instance of the app is initialized.
function initializeAdminApp(): App {
  // Check if the app is already initialized to prevent re-initialization.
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

// This function provides the initialized SDKs for server-side usage.
export function getAdminSdks() {
  const app = initializeAdminApp();
  return {
    firestore: getFirestore(app),
    storage: getStorage(app),
  };
}
