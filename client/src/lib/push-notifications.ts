/**
 * Push Notification Registration Utility
 * Handles browser push notification subscription and backend registration
 */

import { auth } from '@/lib/firebase';

const urlBase64ToUint8Array = (base64String: string): Uint8Array => {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

export interface PushSubscriptionResult {
  success: boolean;
  subscription?: PushSubscription;
  error?: string;
}

/**
 * Register for push notifications
 * 1. Registers service worker if not already registered
 * 2. Requests notification permission from browser
 * 3. Subscribes to push notifications
 * 4. Sends subscription to backend
 */
export async function registerPushNotifications(): Promise<PushSubscriptionResult> {
  try {
    // Check if browser supports service workers and push
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      return {
        success: false,
        error: 'Push notifications are not supported in this browser'
      };
    }

    // Request notification permission
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return {
        success: false,
        error: 'Notification permission denied'
      };
    }

    // Register service worker
    let registration: ServiceWorkerRegistration;
    try {
      registration = await navigator.serviceWorker.register('/sw.js');
      console.log('[Push] Service worker registered:', registration.scope);
    } catch (error) {
      console.error('[Push] Service worker registration failed:', error);
      return {
        success: false,
        error: 'Failed to register service worker'
      };
    }

    // Wait for service worker to be ready
    await navigator.serviceWorker.ready;

    // Get VAPID public key from backend
    const vapidResponse = await fetch('/api/push/vapid-public-key');
    if (!vapidResponse.ok) {
      return {
        success: false,
        error: 'Failed to get VAPID key from server'
      };
    }

    const { publicKey } = await vapidResponse.json();
    const applicationServerKey = urlBase64ToUint8Array(publicKey);

    // Subscribe to push notifications
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey
    });

    console.log('[Push] Push subscription created:', subscription.endpoint);

    // Get Firebase auth token
    const user = auth.currentUser;
    if (!user) {
      return {
        success: false,
        error: 'User not authenticated'
      };
    }

    const token = await user.getIdToken();

    // Send subscription to backend
    const subscribeResponse = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        subscription: subscription.toJSON()
      })
    });

    if (!subscribeResponse.ok) {
      return {
        success: false,
        error: 'Failed to save subscription to server'
      };
    }

    console.log('[Push] ✅ Push notifications successfully registered');
    return {
      success: true,
      subscription
    };

  } catch (error) {
    console.error('[Push] Error registering push notifications:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    };
  }
}

/**
 * Unsubscribe from push notifications
 */
export async function unregisterPushNotifications(): Promise<boolean> {
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    if (subscription) {
      // Unsubscribe from browser
      await subscription.unsubscribe();

      // Get Firebase auth token
      const user = auth.currentUser;
      if (user) {
        const token = await user.getIdToken();

        // Notify backend
        await fetch('/api/push/unsubscribe', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            endpoint: subscription.endpoint
          })
        });
      }

      console.log('[Push] ✅ Push notifications unsubscribed');
      return true;
    }

    return false;
  } catch (error) {
    console.error('[Push] Error unsubscribing:', error);
    return false;
  }
}

/**
 * Check if push notifications are currently subscribed
 */
export async function isPushSubscribed(): Promise<boolean> {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      return false;
    }

    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    return subscription !== null;
  } catch (error) {
    console.error('[Push] Error checking subscription status:', error);
    return false;
  }
}
