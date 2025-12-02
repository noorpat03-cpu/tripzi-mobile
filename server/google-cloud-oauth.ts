import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import crypto from 'crypto';

// Gmail API scopes - we need readonly to read inbox and attachments
const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.modify', // For marking emails as read
  'https://www.googleapis.com/auth/drive.file', // For Google Drive file uploads (itinerary sharing)
];

const ENCRYPTION_ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

interface StoredCredentials {
  access_token: string;
  refresh_token: string;
  scope: string;
  token_type: string;
  expiry_date: number;
}

function getEncryptionKey(): Buffer {
  const key = process.env.GMAIL_TOKEN_ENCRYPTION_KEY;
  if (!key) {
    throw new Error('GMAIL_TOKEN_ENCRYPTION_KEY environment variable is not set');
  }
  
  const keyBuffer = Buffer.from(key, 'hex');
  if (keyBuffer.length !== 32) {
    throw new Error('GMAIL_TOKEN_ENCRYPTION_KEY must be a 32-byte (64 character) hex string');
  }
  
  return keyBuffer;
}

export function encryptRefreshToken(token: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  
  const cipher = crypto.createCipheriv(ENCRYPTION_ALGORITHM, key, iv);
  
  let encrypted = cipher.update(token, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();
  
  return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
}

export function decryptRefreshToken(encryptedData: string): string {
  const key = getEncryptionKey();
  const parts = encryptedData.split(':');
  
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted token format');
  }
  
  const iv = Buffer.from(parts[0], 'hex');
  const authTag = Buffer.from(parts[1], 'hex');
  const encrypted = parts[2];
  
  const decipher = crypto.createDecipheriv(ENCRYPTION_ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  
  return decrypted;
}

class GoogleCloudOAuthService {
  private oauth2Client: OAuth2Client | null = null;
  private credentials: StoredCredentials | null = null;

  constructor() {
    this.initializeOAuthClient();
  }

  private initializeOAuthClient() {
    const clientId = process.env.GOOGLE_CLOUD_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLOUD_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_CLOUD_REDIRECT_URI || 'http://localhost:5000/api/gmail/oauth/callback';

    if (!clientId || !clientSecret) {
      console.warn('⚠️ Google Cloud OAuth credentials not configured');
      return;
    }

    this.oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      redirectUri
    );

    // Load stored credentials if available
    this.loadStoredCredentials();
  }

  private loadStoredCredentials() {
    try {
      const storedToken = process.env.GOOGLE_CLOUD_REFRESH_TOKEN;
      if (storedToken) {
        this.credentials = {
          refresh_token: storedToken,
          access_token: '',
          scope: GMAIL_SCOPES.join(' '),
          token_type: 'Bearer',
          expiry_date: 0,
        };
        
        if (this.oauth2Client) {
          this.oauth2Client.setCredentials(this.credentials);
          console.log('✅ Google Cloud OAuth: Loaded stored credentials');
        }
      }
    } catch (error) {
      console.error('Error loading stored credentials:', error);
    }
  }

  /**
   * Generate OAuth URL for backend service authorization
   */
  getAuthUrl(): string {
    if (!this.oauth2Client) {
      throw new Error('OAuth client not initialized');
    }

    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline', // Get refresh token
      scope: GMAIL_SCOPES,
      prompt: 'consent', // Force consent screen to get refresh token
    });
  }

  /**
   * Generate OAuth URL for user Gmail connections (uses different redirect URI)
   */
  getUserAuthUrl(): string {
    const clientId = process.env.GOOGLE_CLOUD_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLOUD_CLIENT_SECRET;
    
    if (!clientId || !clientSecret) {
      throw new Error('OAuth client not configured');
    }

    // Determine redirect URI based on environment
    let redirectUri: string;
    if (process.env.REPLIT_DOMAINS) {
      // REPLIT_DOMAINS may contain comma-separated domains
      // Prefer custom domain (non-replit.app) if available for cleaner branding
      const domains = process.env.REPLIT_DOMAINS.split(',').map(d => d.trim());
      const customDomain = domains.find(d => !d.includes('.replit.app'));
      const primaryDomain = customDomain || domains[0];
      redirectUri = `https://${primaryDomain}/api/user/gmail/callback`;
    } else if (process.env.REPLIT_DEPLOYMENT_URL) {
      // Custom deployment URL
      redirectUri = `${process.env.REPLIT_DEPLOYMENT_URL}/api/user/gmail/callback`;
    } else {
      // Local development
      redirectUri = 'http://localhost:5000/api/user/gmail/callback';
    }

    // Create temporary OAuth client with user callback redirect URI
    const userOAuthClient = new google.auth.OAuth2(
      clientId,
      clientSecret,
      redirectUri
    );

    return userOAuthClient.generateAuthUrl({
      access_type: 'offline',
      scope: GMAIL_SCOPES,
      prompt: 'consent',
    });
  }

  /**
   * Exchange authorization code for tokens
   */
  async getTokensFromCode(code: string): Promise<StoredCredentials> {
    if (!this.oauth2Client) {
      throw new Error('OAuth client not initialized');
    }

    const { tokens } = await this.oauth2Client.getToken(code);
    this.oauth2Client.setCredentials(tokens);

    this.credentials = {
      access_token: tokens.access_token || '',
      refresh_token: tokens.refresh_token || '',
      scope: tokens.scope || GMAIL_SCOPES.join(' '),
      token_type: tokens.token_type || 'Bearer',
      expiry_date: tokens.expiry_date || 0,
    };

    console.log('✅ OAuth tokens obtained successfully');
    console.log('⚠️ IMPORTANT: Store this refresh token as GOOGLE_CLOUD_REFRESH_TOKEN:');
    console.log('Refresh Token:', this.credentials.refresh_token);

    return this.credentials;
  }

  /**
   * Get valid Gmail client (auto-refreshes token if needed)
   */
  async getGmailClient() {
    if (!this.oauth2Client) {
      throw new Error('OAuth client not initialized. Please set GOOGLE_CLOUD_CLIENT_ID and GOOGLE_CLOUD_CLIENT_SECRET');
    }

    // Check if token needs refresh
    const now = Date.now();
    if (this.credentials && this.credentials.expiry_date && this.credentials.expiry_date < now) {
      console.log('🔄 Refreshing access token...');
      const { credentials } = await this.oauth2Client.refreshAccessToken();
      this.oauth2Client.setCredentials(credentials);
      
      if (this.credentials) {
        this.credentials.access_token = credentials.access_token || '';
        this.credentials.expiry_date = credentials.expiry_date || 0;
      }
    }

    return google.gmail({ version: 'v1', auth: this.oauth2Client });
  }

  /**
   * Check if OAuth is configured and ready
   */
  isConfigured(): boolean {
    return this.oauth2Client !== null && this.credentials !== null && !!this.credentials.refresh_token;
  }

  /**
   * Get OAuth client for Pub/Sub operations
   */
  getOAuthClient(): OAuth2Client {
    if (!this.oauth2Client) {
      throw new Error('OAuth client not initialized');
    }
    return this.oauth2Client;
  }

  /**
   * Get the email address of the authenticated Gmail account
   */
  async getAuthenticatedEmail(): Promise<string | null> {
    try {
      const gmail = await this.getGmailClient();
      const profile = await gmail.users.getProfile({ userId: 'me' });
      return profile.data.emailAddress || null;
    } catch (error) {
      console.error('Error getting Gmail profile:', error);
      return null;
    }
  }

  /**
   * Create a Gmail client for a specific user using their stored encrypted refresh token
   * This is the key method for per-user Gmail processing
   */
  async getUserGmailClient(encryptedRefreshToken: string): Promise<{ gmail: any; oauthClient: OAuth2Client }> {
    const clientId = process.env.GOOGLE_CLOUD_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLOUD_CLIENT_SECRET;
    
    if (!clientId || !clientSecret) {
      throw new Error('OAuth client not configured');
    }

    // Decrypt the user's refresh token
    const refreshToken = decryptRefreshToken(encryptedRefreshToken);
    
    // Create a new OAuth client for this user
    const userOAuthClient = new google.auth.OAuth2(clientId, clientSecret);
    userOAuthClient.setCredentials({
      refresh_token: refreshToken,
    });

    // Auto-refresh the access token
    const { credentials } = await userOAuthClient.refreshAccessToken();
    userOAuthClient.setCredentials(credentials);

    return {
      gmail: google.gmail({ version: 'v1', auth: userOAuthClient }),
      oauthClient: userOAuthClient,
    };
  }

  /**
   * Set up Gmail Watch (push notifications) for a user's mailbox
   * The watch will send notifications to our Pub/Sub topic when new emails arrive
   */
  async setupUserGmailWatch(encryptedRefreshToken: string): Promise<{
    historyId: string;
    expiration: Date;
    resourceId: string;
  }> {
    const { gmail } = await this.getUserGmailClient(encryptedRefreshToken);
    
    // Get current historyId first
    const profile = await gmail.users.getProfile({ userId: 'me' });
    const currentHistoryId = profile.data.historyId;
    
    // Set up watch on the INBOX
    // Topic should be: projects/<project-id>/topics/<topic-name>
    const projectId = process.env.GOOGLE_CLOUD_PROJECT_ID || 'tripzi-app';
    const topicName = process.env.GMAIL_PUBSUB_TOPIC || 'gmail-notifications';
    const topicPath = `projects/${projectId}/topics/${topicName}`;
    
    console.log(`📧 [Gmail Watch] Setting up watch for topic: ${topicPath}`);
    
    const watchResponse = await gmail.users.watch({
      userId: 'me',
      requestBody: {
        topicName: topicPath,
        labelIds: ['INBOX'],
        labelFilterBehavior: 'INCLUDE',
      },
    });
    
    const expiration = new Date(parseInt(watchResponse.data.expiration || '0'));
    const resourceId = watchResponse.data.resourceId || '';
    
    console.log(`✅ [Gmail Watch] Watch set up successfully:`);
    console.log(`   - historyId: ${currentHistoryId}`);
    console.log(`   - expiration: ${expiration.toISOString()}`);
    console.log(`   - resourceId: ${resourceId}`);
    
    return {
      historyId: currentHistoryId || '',
      expiration,
      resourceId,
    };
  }

  /**
   * Stop Gmail Watch for a user (cleanup)
   */
  async stopUserGmailWatch(encryptedRefreshToken: string): Promise<void> {
    try {
      const { gmail } = await this.getUserGmailClient(encryptedRefreshToken);
      await gmail.users.stop({ userId: 'me' });
      console.log('✅ [Gmail Watch] Watch stopped');
    } catch (error) {
      console.error('❌ [Gmail Watch] Error stopping watch:', error);
    }
  }

  /**
   * Get Gmail history since a specific historyId for incremental sync
   * This is how we process new messages efficiently after a push notification
   */
  async getUserGmailHistory(
    encryptedRefreshToken: string, 
    startHistoryId: string
  ): Promise<{ messages: string[]; newHistoryId: string }> {
    const { gmail } = await this.getUserGmailClient(encryptedRefreshToken);
    
    const messageIds: string[] = [];
    let pageToken: string | undefined;
    let latestHistoryId = startHistoryId;
    
    do {
      const historyResponse: any = await gmail.users.history.list({
        userId: 'me',
        startHistoryId,
        historyTypes: ['messageAdded'],
        labelId: 'INBOX',
        pageToken,
      });
      
      // Extract message IDs from history
      const history = historyResponse.data.history || [];
      for (const item of history) {
        if (item.messagesAdded) {
          for (const msg of item.messagesAdded) {
            if (msg.message?.id && !messageIds.includes(msg.message.id)) {
              messageIds.push(msg.message.id);
            }
          }
        }
      }
      
      // Update latest historyId
      if (historyResponse.data.historyId) {
        latestHistoryId = historyResponse.data.historyId;
      }
      
      pageToken = historyResponse.data.nextPageToken;
    } while (pageToken);
    
    return { messages: messageIds, newHistoryId: latestHistoryId };
  }
}

// Singleton instance
export const googleCloudOAuth = new GoogleCloudOAuthService();
