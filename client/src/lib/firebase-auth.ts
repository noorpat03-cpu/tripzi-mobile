import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  OAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from 'firebase/auth';
import { auth } from './firebase';
import { puterTTS } from './puterTTS';

// Google Sign-In
export const signInWithGoogle = async () => {
  try {
    const provider = new GoogleAuthProvider();
    // Add scopes for Google Drive and Photos access
    provider.addScope('https://www.googleapis.com/auth/drive.file');
    provider.addScope('https://www.googleapis.com/auth/photoslibrary.readonly');
    
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    
    return {
      user: result.user,
      accessToken: credential?.accessToken
    };
  } catch (error: any) {
    throw new Error(error.message || 'Google sign-in failed');
  }
};

// Apple Sign-In
export const signInWithApple = async () => {
  try {
    const provider = new OAuthProvider('apple.com');
    provider.addScope('email');
    provider.addScope('name');
    
    const result = await signInWithPopup(auth, provider);
    return {
      user: result.user
    };
  } catch (error: any) {
    throw new Error(error.message || 'Apple sign-in failed');
  }
};

// Email Sign-In
export const signInWithEmail = async (email: string, password: string) => {
  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    return {
      user: result.user
    };
  } catch (error: any) {
    throw new Error(error.message || 'Email sign-in failed');
  }
};

// Create Account with Email
export const createAccountWithEmail = async (email: string, password: string) => {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    return {
      user: result.user
    };
  } catch (error: any) {
    throw new Error(error.message || 'Account creation failed');
  }
};

// Sign Out
export const signOutUser = async () => {
  try {
    // Sign out of Firebase
    await signOut(auth);
    
    // Also sign out of Puter to ensure fresh account on next login
    if (puterTTS.isAuthenticated()) {
      await puterTTS.signOut();
      console.log('✅ Signed out of both Tripzi and Puter');
    }
  } catch (error: any) {
    throw new Error(error.message || 'Sign out failed');
  }
};