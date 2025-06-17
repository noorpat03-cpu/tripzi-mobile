import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  GoogleAuthProvider, 
  OAuthProvider, 
  signInWithPopup, 
  signInWithRedirect, 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  getRedirectResult, 
  signOut,
  updateProfile 
} from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: `${import.meta.env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: `${import.meta.env.VITE_FIREBASE_PROJECT_ID}.firebasestorage.app`,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Debug Firebase configuration
console.log('Firebase config check:', {
  hasApiKey: !!firebaseConfig.apiKey,
  hasProjectId: !!firebaseConfig.projectId,
  hasAppId: !!firebaseConfig.appId,
  authDomain: firebaseConfig.authDomain
});

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Configure providers with enhanced scopes
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.addScope('https://www.googleapis.com/auth/drive.file'); // Google Drive access
googleProvider.addScope('https://www.googleapis.com/auth/photoslibrary.readonly'); // Google Photos access

export const appleProvider = new OAuthProvider('apple.com');
appleProvider.addScope('email');
appleProvider.addScope('name');

// Authentication functions using redirect to avoid popup issues
export const signInWithGoogle = async () => {
  try {
    console.log('Initiating Google sign-in with redirect...');
    await signInWithRedirect(auth, googleProvider);
    // Don't return anything - redirect will handle the flow
  } catch (error: any) {
    console.error('Google authentication error:', error);
    throw new Error(error.message || 'Google sign-in failed. Please try again.');
  }
};

export const signInWithApple = async () => {
  try {
    console.log('Initiating Apple sign-in with redirect...');
    await signInWithRedirect(auth, appleProvider);
    // Don't return anything - redirect will handle the flow
  } catch (error: any) {
    console.error('Apple authentication error:', error);
    throw new Error(error.message || 'Apple sign-in failed. Please try again.');
  }
};

export const signInWithGoogleRedirect = () => signInWithRedirect(auth, googleProvider);
export const signInWithAppleRedirect = () => signInWithRedirect(auth, appleProvider);

// Email authentication
export const signInWithEmail = (email: string, password: string) => 
  signInWithEmailAndPassword(auth, email, password);

export const createAccountWithEmail = (email: string, password: string) =>
  createUserWithEmailAndPassword(auth, email, password);

export const resetPassword = (email: string) =>
  sendPasswordResetEmail(auth, email);

export const updateUserProfile = (displayName: string, photoURL?: string) =>
  updateProfile(auth.currentUser!, { displayName, photoURL });

export const handleRedirectResult = () => getRedirectResult(auth);
export const signOutUser = () => signOut(auth);

export default app;