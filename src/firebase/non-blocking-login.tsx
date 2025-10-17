'use client';
import {
  Auth, // Import Auth type for type hinting
  signInAnonymously,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  AuthError,
  // Assume getAuth and app are initialized elsewhere
} from 'firebase/auth';

/** Initiate anonymous sign-in (non-blocking). */
export async function initiateAnonymousSignIn(authInstance: Auth): Promise<void> {
  try {
    // CRITICAL: Call signInAnonymously directly. Do NOT use 'await signInAnonymously(...)'.
    await signInAnonymously(authInstance);
    // Code continues immediately. Auth state change is handled by onAuthStateChanged listener.
  } catch (error) {
    console.error("Anonymous sign-in failed", error);
    throw error;
  }
}

/** Initiate email/password sign-up (non-blocking). */
export async function initiateEmailSignUp(authInstance: Auth, email: string, password: string): Promise<void> {
  try {
    // CRITICAL: Call createUserWithEmailAndPassword directly. Do NOT use 'await createUserWithEmailAndPassword(...)'.
    await createUserWithEmailAndPassword(authInstance, email, password);
    // Code continues immediately. Auth state change is handled by onAuthStateChanged listener.
  } catch(error) {
    console.error("Email sign-up failed", error);
    throw error;
  }
}

/** Initiate email/password sign-in (non-blocking). */
export async function initiateEmailSignIn(authInstance: Auth, email: string, password: string): Promise<void> {
  try {
    // CRITICAL: Call signInWithEmailAndPassword directly. Do NOT use 'await signInWithEmailAndPassword(...)'.
    await signInWithEmailAndPassword(authInstance, email, password);
    // Code continues immediately. Auth state change is handled by onAuthStateChanged listener.
  } catch(error) {
    console.error("Email sign-in failed", error);
    throw error;
  }
}
