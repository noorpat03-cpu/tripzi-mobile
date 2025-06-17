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

// Authentication functions with better error handling
export const signInWithGoogle = async () => {
  try {
    console.log('Initiating Google sign-in...');
    const result = await signInWithPopup(auth, googleProvider);
    console.log('Google sign-in successful:', result.user.email);
    return result;
  } catch (error: any) {
    console.error('Google authentication error:', error);
    
    // Handle specific Firebase auth errors
    if (error.code === 'auth/popup-blocked') {
      throw new Error('Popup was blocked. Please allow popups for this site and try again.');
    }
    if (error.code === 'auth/popup-closed-by-user') {
      throw new Error('Sign-in was cancelled. Please try again.');
    }
    if (error.code === 'auth/configuration-not-found') {
      throw new Error('Google sign-in is not properly configured. Please contact support.');
    }
    if (error.code === 'auth/invalid-api-key') {
      throw new Error('Authentication service is misconfigured. Please contact support.');
    }
    
    // Generic error message for other cases
    throw new Error(error.message || 'Google sign-in failed. Please try again.');
  }
};

export const signInWithApple = async () => {
  try {
    console.log('Initiating Apple sign-in...');
    const result = await signInWithPopup(auth, appleProvider);
    console.log('Apple sign-in successful:', result.user.email);
    return result;
  } catch (error: any) {
    console.error('Apple authentication error:', error);
    
    // Handle specific Firebase auth errors
    if (error.code === 'auth/popup-blocked') {
      throw new Error('Popup was blocked. Please allow popups for this site and try again.');
    }
    if (error.code === 'auth/popup-closed-by-user') {
      throw new Error('Sign-in was cancelled. Please try again.');
    }
    if (error.code === 'auth/configuration-not-found') {
      throw new Error('Apple sign-in is not properly configured. Please contact support.');
    }
    
    // Generic error message for other cases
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