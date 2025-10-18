import { firebaseConfig } from '@/firebase/config';
import { initializeApp, getApps, getApp, FirebaseApp, FirebaseOptions } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// This function initializes Firebase for server-side usage.
// It ensures that only one instance of the app is initialized.
function initializeAdminApp() {
  if (getApps().length) {
    return getApp();
  }

  let firebaseApp;
  try {
    // Attempt to initialize via Firebase App Hosting environment variables
    firebaseApp = initializeApp();
  } catch (e) {
    if (!Object.keys(firebaseConfig).length) {
        console.error("Firebase automatic initialization failed for server, and the local firebaseConfig is empty.");
        throw new Error("Firebase configuration is missing for server-side rendering.");
    }
    firebaseApp = initializeApp(firebaseConfig as FirebaseOptions, "firebase-admin-app");
  }

  return firebaseApp;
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

    