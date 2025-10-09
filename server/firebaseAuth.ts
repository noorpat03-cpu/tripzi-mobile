import { RequestHandler } from 'express';

export const verifyFirebaseToken: RequestHandler = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const token = authHeader.split('Bearer ')[1];

  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    
    (req as any).firebaseUser = {
      uid: payload.user_id || payload.sub,
      email: payload.email,
    };
    
    next();
  } catch (error) {
    console.error('Firebase token parsing error:', error);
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
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    
    (req as any).firebaseUser = {
      uid: payload.user_id || payload.sub,
      email: payload.email,
    };
  } catch (error) {
    console.error('Optional Firebase token parsing error:', error);
  }
  
  next();
};
