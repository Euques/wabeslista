'use client';

import { firebaseConfig } from '@/firebase/config';
import { initializeApp, getApps, getApp, FirebaseApp, FirebaseOptions } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore'
import { getStorage } from 'firebase/storage';

// IMPORTANT: DO NOT MODIFY THIS FUNCTION
export function initializeFirebase() {
  if (getApps().length) {
    return getSdks(getApp());
  }

  // Important! Firebase App Hosting integrates with the initializeApp() function to provide
  // the environment variables needed to populate the FirebaseOptions in production.
  // It is critical that we attempt to call initializeApp() without arguments first.
  let firebaseApp;
  try {
    // Attempt to initialize via Firebase App Hosting environment variables
    firebaseApp = initializeApp();
  } catch (e) {
    // If the automatic initialization fails, and the local config is also empty,
    // then we have a problem.
    if (!Object.keys(firebaseConfig).length) {
        console.error("Firebase automatic initialization failed, and the local firebaseConfig is empty. Please ensure your app is properly configured.", e);
        // We throw an error here because the app cannot function without a config.
        throw new Error("Firebase configuration is missing.");
    }
    // If auto-init fails but we have a local config, use it.
    // This is the expected path for local development.
    firebaseApp = initializeApp(firebaseConfig as FirebaseOptions);
  }

  return getSdks(firebaseApp);
}

export function getSdks(firebaseApp: FirebaseApp) {
  return {
    firebaseApp,
    auth: getAuth(firebaseApp),
    firestore: getFirestore(firebaseApp),
    storage: getStorage(firebaseApp),
  };
}

export * from './provider';
export * from './client-provider';
export * from './firestore/use-collection';
export * from './firestore/use-doc';
export * from './non-blocking-updates';
export * from './non-blocking-login';
export * from './errors';
export * from './error-emitter';
