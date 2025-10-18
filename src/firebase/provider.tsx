'use client';

import React, { DependencyList, createContext, useContext, ReactNode, useMemo, useState, useEffect } from 'react';
import { FirebaseApp, getApps, getApp, initializeApp, FirebaseOptions } from 'firebase/app';
import { Firestore, getFirestore } from 'firebase/firestore';
import { Auth, User, onAuthStateChanged, getAuth } from 'firebase/auth';
import { FirebaseStorage, getStorage } from 'firebase/storage';
import { firebaseConfig } from '@/firebase/config';
import { FirebaseErrorListener } from '@/components/FirebaseErrorListener';
import { Loader2 } from 'lucide-react';

interface FirebaseProviderProps {
  children: ReactNode;
}

interface FirebaseServices {
  firebaseApp: FirebaseApp;
  firestore: Firestore;
  auth: Auth;
  storage: FirebaseStorage;
}

interface UserAuthState {
  user: User | null;
  isUserLoading: boolean;
  userError: Error | null;
}

interface FirebaseContextState extends UserAuthState {
  services: FirebaseServices | null;
  isInitializing: boolean;
}

export interface FirebaseServicesAndUser extends UserAuthState {
  services: FirebaseServices;
}

export type UserHookResult = UserAuthState;

function initializeFirebaseServices(): FirebaseServices {
  if (getApps().length) {
    const app = getApp();
    return {
      firebaseApp: app,
      auth: getAuth(app),
      firestore: getFirestore(app),
      storage: getStorage(app),
    };
  }
  
  let firebaseApp;
  try {
    firebaseApp = initializeApp(firebaseConfig as FirebaseOptions);
  } catch (e) {
      console.error("Firebase initialization failed.", e);
      throw new Error("Could not initialize Firebase. Please check your configuration.");
  }
  
  return {
    firebaseApp,
    auth: getAuth(firebaseApp),
    firestore: getFirestore(firebaseApp),
    storage: getStorage(firebaseApp),
  };
}

export const FirebaseContext = createContext<FirebaseContextState | undefined>(undefined);

export const FirebaseProvider: React.FC<FirebaseProviderProps> = ({ children }) => {
  const [userAuthState, setUserAuthState] = useState<UserAuthState>({
    user: null,
    isUserLoading: true,
    userError: null,
  });

  const services = useMemo<FirebaseServices | null>(() => {
    try {
      return initializeFirebaseServices();
    } catch (e) {
      console.error("Failed to initialize Firebase services", e);
      return null;
    }
  }, []);

  const isInitializing = !services;

  useEffect(() => {
    if (isInitializing || !services?.auth) {
      if (!isInitializing) {
         setUserAuthState({ user: null, isUserLoading: false, userError: new Error("Auth service not available.") });
      }
      return;
    }
  
    const unsubscribe = onAuthStateChanged(
      services.auth,
      (firebaseUser) => {
        setUserAuthState({ user: firebaseUser, isUserLoading: false, userError: null });
      },
      (error) => {
        console.error("FirebaseProvider: Auth state change error:", error);
        setUserAuthState({ user: null, isUserLoading: false, userError: error });
      }
    );
  
    return () => unsubscribe();
  }, [isInitializing, services]);

  const contextValue = useMemo((): FirebaseContextState => ({
    services,
    isInitializing,
    ...userAuthState,
  }), [services, isInitializing, userAuthState]);

  if (isInitializing || userAuthState.isUserLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background text-foreground">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 animate-spin text-primary" />
          <p className="text-muted-foreground">Conectando...</p>
        </div>
      </div>
    );
  }

  return (
    <FirebaseContext.Provider value={contextValue}>
      <FirebaseErrorListener />
      {children}
    </FirebaseContext.Provider>
  );
};

// --- Hooks ---
const useFirebaseContext = (): FirebaseContextState => {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useFirebase hook must be used within a FirebaseProvider.');
  }
  return context;
}

export const useFirebase = (): FirebaseServicesAndUser => {
  const context = useFirebaseContext();
  if (!context.services) {
    throw new Error('Firebase services not available. Check FirebaseProvider setup.');
  }
  return {
    services: context.services,
    user: context.user,
    isUserLoading: context.isUserLoading,
    userError: context.userError,
  };
};

export const useAuth = (): Auth => useFirebase().services.auth;
export const useFirestore = (): Firestore => useFirebase().services.firestore;
export const useFirebaseApp = (): FirebaseApp => useFirebase().services.firebaseApp;
export const useStorage = (): FirebaseStorage => useFirebase().services.storage;
export const useUser = (): UserHookResult => {
    const { user, isUserLoading, userError } = useFirebaseContext();
    return { user, isUserLoading, userError };
};

export function useMemoFirebase<T extends object>(factory: () => T, deps: DependencyList): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const memoized = useMemo(factory, deps);
  if (memoized) {
    // Add a non-enumerable property to mark this object as memoized.
    Object.defineProperty(memoized, '__memo', { value: true, enumerable: false });
  }
  return memoized;
}
