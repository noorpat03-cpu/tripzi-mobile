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

// Google Sign-In with popup fallback
export const signInWithGoogle = async () => {
  console.log('🔍 Starting Google sign-in...');
  console.log('Current domain:', window.location.hostname);
  console.log('Current URL:', window.location.href);
  
  try {
    const provider = new GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    
    // Set custom parameters
    provider.setCustomParameters({
      prompt: 'select_account'
    });
    
    console.log('🚀 Attempting popup sign-in first...');
    
    // Try popup first, then fallback to redirect
    try {
      const result = await signInWithPopup(auth, provider);
      console.log('✅ Popup sign-in successful');
      console.log('User:', {
        uid: result.user.uid,
        email: result.user.email,
        displayName: result.user.displayName
      });
      return result;
    } catch (popupError: any) {
      console.log('Popup failed, trying redirect method...');
      console.log('Popup error:', popupError.code);
      
      if (popupError.code === 'auth/popup-blocked' || 
          popupError.code === 'auth/popup-closed-by-user' ||
          popupError.code === 'auth/cancelled-popup-request') {
        console.log('🔄 Falling back to redirect method...');
        await signInWithRedirect(auth, provider);
        console.log('✅ Redirect initiated');
        return null;
      } else {
        throw popupError;
      }
    }
    
  } catch (error: any) {
    console.error('❌ Google sign-in error:', error);
    console.error('Error code:', error.code);
    console.error('Error message:', error.message);
    
    if (error.code === 'auth/unauthorized-domain') {
      console.error('🚨 DOMAIN ERROR: Add domain to Firebase authorized domains');
      console.error('Current domain:', window.location.hostname);
      throw new Error(`Domain ${window.location.hostname} not authorized. Please add it to Firebase Console.`);
    } else if (error.code === 'auth/operation-not-allowed') {
      console.error('🚨 OAUTH ERROR: Google sign-in not enabled');
      throw new Error('Google sign-in is not enabled in Firebase Console.');
    }
    
    throw error;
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
export const signInWithEmail = async (email: string, password: string) => {
  console.log('🔐 Starting email sign-in...');
  console.log('Email:', email);
  console.log('Auth instance ready:', !!auth);
  
  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    console.log('✅ Email sign-in successful');
    console.log('User:', {
      uid: result.user.uid,
      email: result.user.email,
      emailVerified: result.user.emailVerified
    });
    return result;
  } catch (error: any) {
    console.error('❌ Email sign-in failed:', error);
    console.error('Error details:', {
      code: error.code,
      message: error.message
    });
    throw error;
  }
};

export const createAccountWithEmail = async (email: string, password: string) => {
  console.log('📝 Starting account creation...');
  console.log('Email:', email);
  console.log('Password length:', password.length);
  console.log('Auth instance ready:', !!auth);
  
  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    console.log('✅ Account creation successful');
    console.log('New user:', {
      uid: result.user.uid,
      email: result.user.email,
      emailVerified: result.user.emailVerified
    });
    return result;
  } catch (error: any) {
    console.error('❌ Account creation failed:', error);
    console.error('Error details:', {
      code: error.code,
      message: error.message
    });
    throw error;
  }
};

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