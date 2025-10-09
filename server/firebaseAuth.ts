import { RequestHandler } from 'express';
import admin from 'firebase-admin';

// Initialize Firebase Admin SDK
if (!admin.apps.length) {
  let privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;

  if (privateKey && clientEmail) {
    // Debug: Check what we're receiving
    console.log('🔍 Private key analysis:');
    console.log('  - Length:', privateKey.length);
    console.log('  - Has literal \\n:', privateKey.includes('\\n'));
    console.log('  - Has actual newlines:', privateKey.includes('\n'));
    console.log('  - First 50 chars:', privateKey.substring(0, 50));
    console.log('  - Last 50 chars:', privateKey.substring(privateKey.length - 50));
    
    // Try multiple parsing strategies
    if (!privateKey.includes('\n') && privateKey.includes('\\n')) {
      console.log('  → Converting escaped \\n to actual newlines');
      privateKey = privateKey.replace(/\\n/g, '\n');
    }
    
    // Also handle case where it might be JSON encoded (double escaped)
    if (privateKey.includes('\\\\n')) {
      console.log('  → Converting double-escaped \\\\n to actual newlines');
      privateKey = privateKey.replace(/\\\\n/g, '\n');
    }
    
    try {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: process.env.VITE_FIREBASE_PROJECT_ID,
          clientEmail,
          privateKey,
        }),
      });
      console.log('✅ Firebase Admin SDK initialized');
    } catch (error) {
      console.error('❌ Firebase Admin SDK initialization failed:', error);
      console.error('Private key format issue - please ensure the private key is properly formatted');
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
    };
    
    next();
  } catch (error) {
    console.error('Firebase token verification error:', error);
    return res.status(401).json({ message: "Unauthorized" });
  }
};

export const optionalFirebaseAuth: RequestHandler = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split('Bearer ')[1];

  try {
    const decodedToken = await admin.auth().verifyIdToken(token);
    
    (req as any).firebaseUser = {
      uid: decodedToken.uid,
      email: decodedToken.email,
    };
  } catch (error) {
    console.error('Optional Firebase token verification error:', error);
  }
  
  next();
};
