import { initializeApp } from "firebase/app";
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

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "purvice-travel.firebaseapp.com",
  projectId: "purvice-travel",
  storageBucket: "purvice-travel.firebasestorage.app",
  messagingSenderId: "1082398086378",
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: "G-0EMH57YR6J"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Simple redirect-based authentication
export const signInWithGoogle = () => {
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  signInWithRedirect(auth, provider);
};

export const signInWithApple = () => {
  const provider = new OAuthProvider('apple.com');
  provider.addScope('email');
  provider.addScope('name');
  signInWithRedirect(auth, provider);
};

// Handle redirect result
export const handleRedirectResult = async () => {
  try {
    const result = await getRedirectResult(auth);
    if (result && result.user) {
      console.log('Authentication successful:', result.user.email);
      window.location.href = '/';
    }
    return result;
  } catch (error) {
    console.error('Authentication error:', error);
    throw error;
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