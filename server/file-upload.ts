import multer from 'multer';
import mammoth from 'mammoth';
import type { Request, Response } from 'express';
import Tesseract from 'tesseract.js';

// Dynamic import for pdf-parse - will be loaded when needed
let pdfParse: any = null;

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow PDF, Word docs, text files, email files, AND images (for screenshots, tickets, etc.)
    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
      'application/msword', // .doc
      'text/plain',
      'message/rfc822', // .eml
      'application/vnd.ms-outlook', // .msg
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/heic'
    ];
    
    const allowedExtensions = ['.pdf', '.docx', '.doc', '.txt', '.eml', '.msg', '.jpg', '.jpeg', '.png', '.webp', '.heic'];
    const hasValidType = allowedTypes.includes(file.mimetype);
    const hasValidExtension = allowedExtensions.some(ext => file.originalname.toLowerCase().endsWith(ext));
    
    if (hasValidType || hasValidExtension) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Please upload PDF, Word, Text, Email, or Image files (JPG, PNG, HEIC).'));
    }
  }
});

export const uploadMiddleware = upload.single('file');

// Configure multer for profile picture uploads
const profilePictureUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit for images
  },
  fileFilter: (req, file, cb) => {
    // Allow only image files
    const allowedTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/heic'
    ];
    
    const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.heic'];
    const hasValidType = allowedTypes.includes(file.mimetype);
    const hasValidExtension = allowedExtensions.some(ext => file.originalname.toLowerCase().endsWith(ext));
    
    if (hasValidType || hasValidExtension) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Please upload JPG, PNG, or WEBP images.'));
    }
  }
});

export const profilePictureMiddleware = profilePictureUpload.single('profilePicture');

// Configure multer for receipt uploads (PDFs and images only)
const receiptUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit for receipts
  },
  fileFilter: (req, file, cb) => {
    // SECURITY: Allow only PDFs and images for receipts
    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/heic'
    ];
    
    const allowedExtensions = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.heic'];
    const hasValidType = allowedTypes.includes(file.mimetype);
    const hasValidExtension = allowedExtensions.some(ext => file.originalname.toLowerCase().endsWith(ext));
    
    if (hasValidType || hasValidExtension) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Please upload PDF or image files (JPG, PNG, WEBP, HEIC).'));
    }
  }
});

export const receiptUploadMiddleware = receiptUpload.single('receipt');

// Configure multer for trip document uploads (photos and PDFs)
const documentUpload = multer({
  storage: multer.diskStorage({
    destination: async (req, file, cb) => {
      const uploadsDir = './server/public/documents';
      try {
        const { default: fs } = await import('fs/promises');
        await fs.mkdir(uploadsDir, { recursive: true });
        cb(null, uploadsDir);
      } catch (error) {
        cb(error as Error, uploadsDir);
      }
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      const ext = file.originalname.substring(file.originalname.lastIndexOf('.'));
      cb(null, `doc-${uniqueSuffix}${ext}`);
    }
  }),
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB limit for documents
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/heic'
    ];
    
    const allowedExtensions = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.heic'];
    const hasValidType = allowedTypes.includes(file.mimetype);
    const hasValidExtension = allowedExtensions.some(ext => file.originalname.toLowerCase().endsWith(ext));
    
    if (hasValidType || hasValidExtension) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Please upload PDF or image files.'));
    }
  }
});

export const documentUploadMiddleware = documentUpload.array('documents', 10); // Allow up to 10 files

export async function extractTextFromFile(req: Request, res: Response) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const file = req.file;
    let extractedText = '';

    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      // Extract text from PDF
      try {
        if (!pdfParse) {
          // Try to dynamically import pdf-parse
          const pdfParseModule = await import('pdf-parse');
          pdfParse = pdfParseModule.default;
        }
        const pdfData = await pdfParse(file.buffer);
        extractedText = pdfData.text;
      } catch (error) {
        console.error('PDF parsing error:', error);
        return res.status(400).json({ error: 'PDF processing temporarily unavailable. Please convert your PDF to text and paste it instead.' });
      }
    } else if (file.mimetype.includes('word') || file.originalname.toLowerCase().endsWith('.docx') || file.originalname.toLowerCase().endsWith('.doc')) {
      // Extract text from Word document
      try {
        const result = await mammoth.extractRawText({ buffer: file.buffer });
        extractedText = result.value;
      } catch (error) {
        console.error('Word document parsing error:', error);
        return res.status(400).json({ error: 'Failed to extract text from Word document. The file may be corrupted.' });
      }
    } else if (file.mimetype.includes('image') || ['jpg', 'jpeg', 'png', 'webp', 'heic'].some(ext => file.originalname.toLowerCase().endsWith('.' + ext))) {
      // Extract text from image using OCR (Tesseract)
      try {
        console.log('Processing image with OCR:', file.originalname);
        const result = await Tesseract.recognize(file.buffer, 'eng');
        extractedText = result.data.text;
        
        if (!extractedText || extractedText.trim().length === 0) {
          // If no text found, provide image metadata context
          extractedText = `[IMAGE: ${file.originalname}]\n[This image appears to contain minimal or no readable text. Rachel can still analyze the visual content and provide insights.]`;
        } else {
          // Add image context
          extractedText = `[IMAGE CONTENT FROM: ${file.originalname}]\n\nExtracted Text:\n${extractedText}`;
        }
      } catch (error) {
        console.error('Image OCR error:', error);
        return res.status(400).json({ error: 'Failed to read text from image. Please ensure the image has readable text or try uploading a PDF instead.' });
      }
    } else {
      // Handle text files and email files
      try {
        extractedText = file.buffer.toString('utf-8');
      } catch (error) {
        console.error('Text extraction error:', error);
        return res.status(400).json({ error: 'Failed to extract text from file. Please ensure it contains valid text.' });
      }
    }

    // Clean up the extracted text
    extractedText = extractedText
      .replace(/\r\n/g, '\n') // Normalize line endings
      .replace(/\r/g, '\n')
      .replace(/\n{3,}/g, '\n\n') // Remove excessive line breaks
      .trim();

    if (!extractedText) {
      return res.status(400).json({ error: 'No text could be extracted from the file.' });
    }

    res.json({
      text: extractedText,
      filename: file.originalname,
      size: file.size,
      type: file.mimetype
    });

  } catch (error) {
    console.error('File processing error:', error);
    res.status(500).json({ error: 'Internal server error while processing file' });
  }
}