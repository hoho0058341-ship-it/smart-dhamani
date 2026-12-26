import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getFunctions } from 'firebase/functions';

// Firebase web config is a public client identifier (not a server secret).
// Access is controlled by Firebase Auth + Firestore/Storage security rules.
export const firebaseConfig = {
  apiKey: 'AIzaSyDPG6D0OL9bRq_pznAKWpk7JZbrlr1jl2M',
  authDomain: 'smart-dhamani.firebaseapp.com',
  projectId: 'smart-dhamani',
  storageBucket: 'smart-dhamani.firebasestorage.app',
  messagingSenderId: '46628146048',
  appId: '1:46628146048:web:7cc8a3a38fdd9472000f65',
  measurementId: 'G-EV7PF4R61W',
};

// Public VAPID key for Web Push (FCM). The private key stays in Firebase.
export const FCM_VAPID_KEY =
  'BCXcFe-8by39RGPHSyhUkccmv6_goSVIYtwqGNhJIbNlw1GDrfTh3oxjXNekDr8YBFFBJD9-BmH7sqq5rTHiO1s';

export const firebaseApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export const storage = getStorage(firebaseApp);
export const functions = getFunctions(firebaseApp);
