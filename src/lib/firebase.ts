import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCeAIIA6HCkGFnfuqszsLve9Gk2AWIsX6I",
  authDomain: "studio-5669116883-ca230.firebaseapp.com",
  databaseURL: "https://studio-5669116883-ca230-default-rtdb.firebaseio.com",
  projectId: "studio-5669116883-ca230",
  storageBucket: "studio-5669116883-ca230.firebasestorage.app",
  messagingSenderId: "473188531141",
  appId: "1:473188531141:web:0f9bf4c1e60c75c00069ac"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app);
const storage = getStorage(app);
const auth = getAuth(app);

export { app, db, storage, auth };
