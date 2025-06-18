// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { 
  getAuth, 
  signInWithRedirect,
  signInWithPopup,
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

// Google Sign-In with enhanced error handling
export const signInWithGoogle = async () => {
  console.log('🚀 Initiating Google authentication...');
  console.log('Domain:', window.location.hostname);
  console.log('Full URL:', window.location.href);
  
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  
  // Enhanced custom parameters
  provider.setCustomParameters({
    prompt: 'select_account',
    access_type: 'online'
  });
  
  try {
    console.log('✅ Attempting popup authentication...');
    
    const result = await signInWithPopup(auth, provider);
    
    console.log('✅ Google authentication successful');
    console.log('User data:', {
      uid: result.user.uid,
      email: result.user.email,
      displayName: result.user.displayName,
      photoURL: result.user.photoURL
    });
    
    return result;
    
  } catch (error: any) {
    console.error('❌ Google authentication error:', {
      code: error.code,
      message: error.message,
      stack: error.stack
    });
    
    // Enhanced error handling with specific messages
    if (error.code === 'auth/popup-blocked') {
      throw new Error('Browser blocked the authentication popup. Please allow popups and try again.');
    } else if (error.code === 'auth/popup-closed-by-user') {
      throw new Error('Authentication cancelled. Please try again.');
    } else if (error.code === 'auth/unauthorized-domain') {
      throw new Error(`Domain "${window.location.hostname}" is not authorized for Google authentication. Please add it to Firebase console.`);
    } else if (error.code === 'auth/operation-not-allowed') {
      throw new Error('Google sign-in is not enabled. Please contact support.');
    } else if (error.code === 'auth/cancelled-popup-request') {
      throw new Error('Another authentication is in progress. Please wait and try again.');
    }
    
    throw new Error(`Authentication failed: ${error.message || 'Unknown error'}`);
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

export const resetPassword = async (email: string) => {
  console.log('🔄 Starting password reset...');
  console.log('Email:', email);
  console.log('Auth instance:', !!auth);
  console.log('Current domain:', window.location.hostname);
  
  try {
    // Use simple reset without continue URL to avoid domain authorization issues
    await sendPasswordResetEmail(auth, email);
    console.log('✅ Password reset email sent successfully');
    return true;
  } catch (error: any) {
    console.error('❌ Password reset failed:', error);
    console.error('Error details:', {
      code: error.code,
      message: error.message
    });
    
    // Handle specific domain authorization error
    if (error.code === 'auth/unauthorized-continue-uri') {
      throw new Error(`Domain authorization required. Add ${window.location.hostname} to Firebase console → Authentication → Settings → Authorized domains, then try again.`);
    } else if (error.code === 'auth/user-not-found') {
      throw new Error('No account found with this email address.');
    } else if (error.code === 'auth/invalid-email') {
      throw new Error('Invalid email address format.');
    }
    
    throw error;
  }
};

export const updateUserProfile = (displayName: string, photoURL?: string) =>
  updateProfile(auth.currentUser!, { displayName, photoURL });

export const signOutUser = () => signOut(auth);

// Auth state listener
export const onAuthChange = (callback: (user: any) => void) => {
  return onAuthStateChanged(auth, callback);
};

export default app;