import { getApps, initializeApp, App } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import 'firebase-admin/firestore';
import 'firebase-admin/storage';

// This function initializes Firebase for server-side usage.
// It ensures that only one instance of the app is initialized.
function initializeAdminApp(): App {
  // Check if the app is already initialized to prevent re-initialization.
  if (getApps().length) {
    return getApps()[0];
  }
  
  // This environment variable should be automatically set by Firebase App Hosting.
  // It's required for server-side storage operations.
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

  if (!storageBucket) {
      console.warn("CRITICAL: NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET environment variable not set. This is required for Firebase Storage server-side operations.");
  }
  
  // When running in a Google Cloud environment (like App Hosting or Cloud Run),
  // the SDK automatically uses the service account credentials.
  // No need to pass `credential` explicitly.
  const app = initializeApp({
    storageBucket: storageBucket,
  });

  return app;
}

// This function provides the initialized SDKs for server-side usage.
export function getAdminSdks() {
  const app = initializeAdminApp();
  return {
    firestore: getFirestore(app),
    storage: getStorage(app),
  };
}
