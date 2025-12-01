import { google, drive_v3 } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { decryptRefreshToken } from './google-cloud-oauth';
import { storage } from './storage';
import { Readable } from 'stream';

const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file', // Create/edit files created by this app
];

interface DriveUploadResult {
  success: boolean;
  fileId?: string;
  webViewLink?: string;
  webContentLink?: string;
  error?: string;
}

interface ItineraryPdfData {
  tripName: string;
  pdfBuffer: Buffer;
  fileName: string;
}

class GoogleDriveService {
  private getOAuthClient(refreshToken: string): OAuth2Client {
    const clientId = process.env.GOOGLE_CLOUD_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLOUD_CLIENT_SECRET;
    
    if (!clientId || !clientSecret) {
      throw new Error('Google Cloud OAuth credentials not configured');
    }

    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
    oauth2Client.setCredentials({ refresh_token: refreshToken });
    
    return oauth2Client;
  }

  async getDriveClient(userId: string): Promise<drive_v3.Drive | null> {
    try {
      const user = await storage.getUser(userId);
      if (!user?.gmailRefreshToken) {
        console.log(`[GoogleDrive] No refresh token found for user ${userId}`);
        return null;
      }

      const refreshToken = decryptRefreshToken(user.gmailRefreshToken);
      const oauth2Client = this.getOAuthClient(refreshToken);
      
      return google.drive({ version: 'v3', auth: oauth2Client });
    } catch (error) {
      console.error('[GoogleDrive] Error getting Drive client:', error);
      return null;
    }
  }

  async uploadItineraryPdf(
    userId: string,
    data: ItineraryPdfData
  ): Promise<DriveUploadResult> {
    try {
      const drive = await this.getDriveClient(userId);
      
      if (!drive) {
        return {
          success: false,
          error: 'Google Drive not connected. Please connect your Google account in settings.',
        };
      }

      const fileName = data.fileName || `${data.tripName.replace(/[^a-zA-Z0-9 ]/g, '')}_Itinerary.pdf`;

      const readableStream = new Readable();
      readableStream.push(data.pdfBuffer);
      readableStream.push(null);

      const fileMetadata = {
        name: fileName,
        mimeType: 'application/pdf',
      };

      const media = {
        mimeType: 'application/pdf',
        body: readableStream,
      };

      console.log(`[GoogleDrive] Uploading itinerary: ${fileName}`);

      const response = await drive.files.create({
        requestBody: fileMetadata,
        media: media,
        fields: 'id, webViewLink, webContentLink',
      });

      const fileId = response.data.id;

      if (!fileId) {
        return {
          success: false,
          error: 'Failed to get file ID after upload',
        };
      }

      await drive.permissions.create({
        fileId: fileId,
        requestBody: {
          role: 'reader',
          type: 'anyone',
        },
      });

      console.log(`[GoogleDrive] ✅ Uploaded and shared: ${fileName} (ID: ${fileId})`);

      return {
        success: true,
        fileId: fileId,
        webViewLink: response.data.webViewLink || undefined,
        webContentLink: response.data.webContentLink || undefined,
      };
    } catch (error: any) {
      console.error('[GoogleDrive] Upload error:', error);
      
      if (error.code === 403 && error.message?.includes('insufficient')) {
        return {
          success: false,
          error: 'Drive access not authorized. Please reconnect your Google account to grant Drive permissions.',
        };
      }

      return {
        success: false,
        error: error.message || 'Failed to upload to Google Drive',
      };
    }
  }

  async createShareableLink(
    userId: string,
    tripId: number
  ): Promise<{ success: boolean; link?: string; error?: string }> {
    try {
      const { generateItineraryPdf } = await import('./itinerary-pdf-generator');
      
      const pdfResult = await generateItineraryPdf(userId, tripId);
      
      if (!pdfResult.success || !pdfResult.pdfBuffer) {
        return {
          success: false,
          error: pdfResult.error || 'Failed to generate PDF',
        };
      }

      const trip = await storage.getTripById(tripId);
      const tripName = trip?.name || `Trip_${tripId}`;

      const uploadResult = await this.uploadItineraryPdf(userId, {
        tripName,
        pdfBuffer: pdfResult.pdfBuffer,
        fileName: `${tripName.replace(/[^a-zA-Z0-9 ]/g, '_')}_Itinerary.pdf`,
      });

      if (!uploadResult.success) {
        return {
          success: false,
          error: uploadResult.error,
        };
      }

      return {
        success: true,
        link: uploadResult.webViewLink || `https://drive.google.com/file/d/${uploadResult.fileId}/view`,
      };
    } catch (error: any) {
      console.error('[GoogleDrive] Error creating shareable link:', error);
      return {
        success: false,
        error: error.message || 'Failed to create shareable link',
      };
    }
  }

  async checkDriveAccess(userId: string): Promise<boolean> {
    try {
      const drive = await this.getDriveClient(userId);
      if (!drive) return false;

      await drive.about.get({ fields: 'user' });
      return true;
    } catch (error: any) {
      console.log('[GoogleDrive] Drive access check failed:', error?.message || error);
      return false;
    }
  }

  async createCombinedShareableLink(
    userId: string,
    options: {
      title: string;
      tripIds: number[];
      subtitle?: string;
    }
  ): Promise<{ success: boolean; link?: string; pdfBuffer?: Buffer; error?: string }> {
    try {
      const { generateCombinedItineraryPdf } = await import('./itinerary-pdf-generator');
      
      console.log(`[GoogleDrive] Creating combined link for ${options.tripIds.length} trips: ${options.tripIds.join(', ')}`);
      
      const pdfResult = await generateCombinedItineraryPdf({
        userId,
        title: options.title,
        tripIds: options.tripIds,
        subtitle: options.subtitle,
      });
      
      if (!pdfResult.success || !pdfResult.pdfBuffer) {
        return {
          success: false,
          error: pdfResult.error || 'Failed to generate combined PDF',
        };
      }

      const sanitizedTitle = options.title.replace(/[^a-zA-Z0-9 ]/g, '_').substring(0, 50);
      const fileName = `${sanitizedTitle}_Itinerary.pdf`;

      const uploadResult = await this.uploadItineraryPdf(userId, {
        tripName: options.title,
        pdfBuffer: pdfResult.pdfBuffer,
        fileName,
      });

      if (!uploadResult.success) {
        return {
          success: false,
          error: uploadResult.error,
        };
      }

      console.log(`[GoogleDrive] ✅ Created combined shareable link for "${options.title}"`);

      return {
        success: true,
        link: uploadResult.webViewLink || `https://drive.google.com/file/d/${uploadResult.fileId}/view`,
        pdfBuffer: pdfResult.pdfBuffer,
      };
    } catch (error: any) {
      console.error('[GoogleDrive] Error creating combined shareable link:', error);
      return {
        success: false,
        error: error.message || 'Failed to create combined shareable link',
      };
    }
  }

  async verifyDriveScope(userId: string): Promise<{ hasScope: boolean; needsReconnect: boolean; error?: string }> {
    try {
      const user = await storage.getUser(userId);
      if (!user?.gmailRefreshToken) {
        return { 
          hasScope: false, 
          needsReconnect: true, 
          error: 'No Google account connected' 
        };
      }

      const refreshToken = decryptRefreshToken(user.gmailRefreshToken);
      const oauth2Client = this.getOAuthClient(refreshToken);

      const drive = google.drive({ version: 'v3', auth: oauth2Client });
      
      await drive.about.get({ fields: 'user' });
      
      console.log('[GoogleDrive] ✅ Drive scope verified for user', userId);
      return { hasScope: true, needsReconnect: false };
    } catch (error: any) {
      const errorMessage = error?.message || String(error);
      
      if (errorMessage.includes('insufficient') || 
          errorMessage.includes('scope') || 
          errorMessage.includes('403') ||
          errorMessage.includes('access')) {
        console.log('[GoogleDrive] ❌ Drive scope not authorized - user needs to reconnect');
        return { 
          hasScope: false, 
          needsReconnect: true, 
          error: 'Google Drive access not authorized. Please reconnect your Google account in Settings to enable Drive sharing.' 
        };
      }

      console.error('[GoogleDrive] Scope verification error:', errorMessage);
      return { 
        hasScope: false, 
        needsReconnect: false, 
        error: errorMessage 
      };
    }
  }
}

export const googleDriveService = new GoogleDriveService();
