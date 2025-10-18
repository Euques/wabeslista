'use client';

// Barrel file for easy imports.

// IMPORTANT: Do not export `initializeFirebase` from here. 
// Initialization is handled within the provider.

export * from './provider';
export * from './firestore/use-collection';
export * from './firestore/use-doc';
export * from './firestore-updates';
export * from './non-blocking-login';
export * from './errors';
export * from './error-emitter';
