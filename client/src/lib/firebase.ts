// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { 
  getAuth, 
  signInWithRedirect, 
  GoogleAuthProvider, 
  OAuthProvider, 
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  onAuthStateChanged
} from "firebase/auth";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyC9ft15gKu4kS7t_hfuiU-ZMwvF02hobFA",
  authDomain: "purvice-travel.firebaseapp.com",
  projectId: "purvice-travel",
  storageBucket: "purvice-travel.firebasestorage.app",
  messagingSenderId: "1082398086378",
  appId: "1:1082398086378:web:188f352e9e7c5a5f9e3393",
  measurementId: "G-0EMH57YR6J"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
export const auth = getAuth(app);

// Google Sign-In
export const signInWithGoogle = () => {
  console.log('Starting Google sign-in...');
  console.log('Current domain:', window.location.hostname);
  try {
    const provider = new GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    provider.addScope('https://www.googleapis.com/auth/drive.file');
    provider.addScope('https://www.googleapis.com/auth/photoslibrary.readonly');
    console.log('Calling signInWithRedirect...');
    signInWithRedirect(auth, provider);
  } catch (error: any) {
    console.error('Error in signInWithGoogle:', error);
    if (error.code === 'auth/unauthorized-domain') {
      console.error('Domain not authorized. Current domain:', window.location.hostname);
      console.error('Please add this domain to Firebase authorized domains');
    }
  }
};

// Apple Sign-In
export const signInWithApple = () => {
  console.log('Starting Apple sign-in...');
  try {
    const provider = new OAuthProvider('apple.com');
    provider.addScope('email');
    provider.addScope('name');
    console.log('Calling signInWithRedirect for Apple...');
    signInWithRedirect(auth, provider);
  } catch (error) {
    console.error('Error in signInWithApple:', error);
  }
};

// Handle redirect result
export const handleRedirectResult = async () => {
  try {
    console.log('=== CHECKING REDIRECT RESULT ===');
    console.log('Current URL:', window.location.href);
    console.log('Auth state before getRedirectResult:', auth.currentUser);
    
    const result = await getRedirectResult(auth);
    console.log('Redirect result:', result);
    
    if (result && result.user) {
      console.log('✅ Authentication successful!');
      console.log('User email:', result.user.email);
      console.log('User displayName:', result.user.displayName);
      console.log('User photoURL:', result.user.photoURL);
      console.log('User ID:', result.user.uid);
      
      // Don't redirect immediately, let the auth state change handle it
      return result;
    } else {
      console.log('No redirect result found');
      console.log('Current auth user after check:', auth.currentUser);
    }
  } catch (error: any) {
    console.error('❌ Authentication error:', error);
    console.error('Error code:', error.code);
    console.error('Error message:', error.message);
    console.error('Error details:', error);
    
    if (error.code === 'auth/unauthorized-domain') {
      console.error('Domain not authorized. Current domain:', window.location.hostname);
    } else if (error.code === 'auth/popup-blocked') {
      console.error('Popup was blocked by browser');
    } else if (error.code === 'auth/cancelled-popup-request') {
      console.error('Popup request was cancelled');
    }
    
    // Don't throw error, just log it to prevent app crashes
    return null;
  }
};

// Email authentication
export const signInWithEmail = (email: string, password: string) => 
  signInWithEmailAndPassword(auth, email, password);

export const createAccountWithEmail = (email: string, password: string) =>
  createUserWithEmailAndPassword(auth, email, password);

export const resetPassword = (email: string) =>
  sendPasswordResetEmail(auth, email);

export const updateUserProfile = (displayName: string, photoURL?: string) =>
  updateProfile(auth.currentUser!, { displayName, photoURL });

export const signOutUser = () => signOut(auth);

// Auth state listener
export const onAuthChange = (callback: (user: any) => void) => {
  return onAuthStateChanged(auth, callback);
};

export default app;