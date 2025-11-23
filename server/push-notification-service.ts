import webpush from 'web-push';
import { db } from './db';
import { sql } from 'drizzle-orm';

// Initialize VAPID keys
const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
const vapidEmail = process.env.VAPID_EMAIL || 'mailto:notifications@tripzi.app';

if (vapidPublicKey && vapidPrivateKey) {
  webpush.setVapidDetails(
    vapidEmail,
    vapidPublicKey,
    vapidPrivateKey
  );
  console.log('✅ Push notification service initialized with VAPID keys');
} else {
  console.warn('⚠️ Push notifications disabled: VAPID keys not configured');
  console.warn('⚠️ Generate keys with: npx web-push generate-vapid-keys');
}

export interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  message?: string;
  tag?: string;
  severity?: 'info' | 'warning' | 'critical';
  data?: any;
}

class PushNotificationService {
  async sendPushNotification(
    subscription: PushSubscription,
    payload: PushNotificationPayload
  ): Promise<boolean> {
    if (!vapidPublicKey || !vapidPrivateKey) {
      console.warn('⚠️ Cannot send push notification: VAPID keys not configured');
      return false;
    }

    try {
      await webpush.sendNotification(
        subscription,
        JSON.stringify(payload)
      );
      console.log(`✅ Push notification sent: ${payload.title}`);
      return true;
    } catch (error: any) {
      console.error('❌ Push notification failed:', error);
      
      // Handle expired subscriptions
      if (error.statusCode === 410) {
        console.log('Subscription expired, should remove from database');
      }
      
      return false;
    }
  }

  async sendToUser(userId: string, payload: PushNotificationPayload): Promise<number> {
    if (!vapidPublicKey || !vapidPrivateKey) {
      console.warn('⚠️ Cannot send push notification: VAPID keys not configured');
      return 0;
    }

    try {
      // Get all subscriptions for this user
      const subscriptions = await db.execute<{ subscription: string }>(
        sql`SELECT subscription FROM push_subscriptions WHERE user_id = ${userId}`
      );

      if (subscriptions.rows.length === 0) {
        console.log(`📭 No push subscriptions found for user ${userId}`);
        return 0;
      }

      // Send to all subscriptions
      // Note: JSONB columns are auto-parsed by Postgres, no need for JSON.parse
      const results = await Promise.allSettled(
        subscriptions.rows.map(row => {
          // Handle both parsed objects and JSON strings for backward compatibility
          const subscription = typeof row.subscription === 'string' 
            ? JSON.parse(row.subscription) 
            : row.subscription;
          return this.sendPushNotification(subscription, payload);
        })
      );

      const successCount = results.filter(r => r.status === 'fulfilled' && r.value).length;
      console.log(`✅ Sent ${successCount}/${subscriptions.rows.length} push notifications to user ${userId}`);
      
      return successCount;
    } catch (error) {
      console.error('❌ Error sending push notifications to user:', error);
      return 0;
    }
  }

  getVapidPublicKey(): string | null {
    return vapidPublicKey || null;
  }
}

export const pushNotificationService = new PushNotificationService();
