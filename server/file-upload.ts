import multer from 'multer';
import mammoth from 'mammoth';
import type { Request, Response } from 'express';

// Dynamic import for pdf-parse to avoid test file issues
let pdfParse: any;
try {
  pdfParse = require('pdf-parse');
} catch (error) {
  console.warn('pdf-parse library not available:', error);
}

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow PDF, Word docs, text files, and email files
    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
      'application/msword', // .doc
      'text/plain',
      'message/rfc822', // .eml
      'application/vnd.ms-outlook' // .msg
    ];
    
    const allowedExtensions = ['.pdf', '.docx', '.doc', '.txt', '.eml', '.msg'];
    const hasValidType = allowedTypes.includes(file.mimetype);
    const hasValidExtension = allowedExtensions.some(ext => file.originalname.toLowerCase().endsWith(ext));
    
    if (hasValidType || hasValidExtension) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Please upload PDF, Word, Text, or Email files.'));
    }
  }
});

export const uploadMiddleware = upload.single('file');

export async function extractTextFromFile(req: Request, res: Response) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const file = req.file;
    let extractedText = '';

    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      // Extract text from PDF
      if (!pdfParse) {
        return res.status(400).json({ error: 'PDF processing is temporarily unavailable. Please convert your PDF to text and try again.' });
      }
      
      try {
        const pdfData = await pdfParse(file.buffer);
        extractedText = pdfData.text;
      } catch (error) {
        console.error('PDF parsing error:', error);
        return res.status(400).json({ error: 'Failed to extract text from PDF. The file may be corrupted or password-protected.' });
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