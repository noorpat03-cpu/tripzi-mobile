import { RequestHandler } from 'express';
import admin from 'firebase-admin';

// Initialize Firebase Admin SDK
if (!admin.apps.length) {
  let privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;

  if (privateKey && clientEmail) {
    // Handle escaped newlines in the private key
    if (!privateKey.includes('\n') && privateKey.includes('\\n')) {
      privateKey = privateKey.replace(/\\n/g, '\n');
    }
    
    try {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: process.env.VITE_FIREBASE_PROJECT_ID,
          clientEmail,
          privateKey,
        }),
      });
      console.log('✅ Firebase Admin SDK initialized - secure token verification enabled');
    } catch (error) {
      console.error('❌ Firebase Admin SDK initialization failed:', error);
      console.error('Please verify Firebase credentials are properly configured');
    }
  } else {
    console.warn('⚠️ Firebase Admin credentials not configured - token verification will fail');
  }
}

export const verifyFirebaseToken: RequestHandler = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const token = authHeader.split('Bearer ')[1];

  try {
    const decodedToken = await admin.auth().verifyIdToken(token);
    
    (req as any).firebaseUser = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      name: decodedToken.name,
    };
    
    next();
  } catch (error) {
    console.error('Firebase token verification error:', error);
    return res.status(401).json({ message: "Unauthorized" });
  }
};

export const optionalFirebaseAuth: RequestHandler = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  console.log('🔐 optionalFirebaseAuth - Auth header present:', !!authHeader);
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    console.log('🔐 optionalFirebaseAuth - No valid auth header, proceeding as anonymous');
    return next();
  }

  const token = authHeader.split('Bearer ')[1];

  try {
    const decodedToken = await admin.auth().verifyIdToken(token);
    
    // Debug: Log all available fields from decoded token
    console.log('🔍 Firebase decoded token fields:', Object.keys(decodedToken));
    console.log('🔍 Firebase token name field:', decodedToken.name);
    
    (req as any).firebaseUser = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      name: decodedToken.name,
    };
    
    console.log('✅ optionalFirebaseAuth - Firebase user verified:', decodedToken.uid);
  } catch (error) {
    console.error('❌ optionalFirebaseAuth - Token verification error:', error);
  }
  
  next();
};
