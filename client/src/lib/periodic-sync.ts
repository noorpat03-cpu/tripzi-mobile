/**
 * Periodic Background Sync Registration
 * Registers periodic background sync for location updates in PWA
 * Allows location updates to continue even when the app is closed
 */

export async function registerPeriodicLocationSync(): Promise<boolean> {
  try {
    // Check if browser supports periodic background sync
    if (!('serviceWorker' in navigator) || !('PeriodicSyncManager' in window)) {
      console.log('[PeriodicSync] ℹ️ Periodic background sync not supported in this browser');
      return false;
    }

    // Get service worker registration
    const registration = await navigator.serviceWorker.ready;
    
    if (!registration.periodicSync) {
      console.log('[PeriodicSync] ℹ️ Periodic sync not available');
      return false;
    }

    try {
      // Register periodic sync for location updates
      // minInterval: 5 minutes minimum (browser can choose 5-10 minutes based on conditions)
      await registration.periodicSync.register('periodic-location-update', {
        minInterval: 5 * 60 * 1000, // 5 minutes
      });
      
      console.log('[PeriodicSync] ✅ Periodic location sync registered (5-10 min intervals)');
      console.log('[PeriodicSync] 📍 Background: App will automatically send location even when closed');
      return true;
    } catch (error: any) {
      // This often happens if user hasn't granted notification permission
      if (error.name === 'NotAllowedError') {
        console.log('[PeriodicSync] ℹ️ Periodic sync requires notification permission');
      } else {
        console.error('[PeriodicSync] Error registering periodic sync:', error);
      }
      return false;
    }
  } catch (error) {
    console.error('[PeriodicSync] Fatal error:', error);
    return false;
  }
}

/**
 * Unregister periodic background sync
 */
export async function unregisterPeriodicLocationSync(): Promise<boolean> {
  try {
    if (!('serviceWorker' in navigator)) return false;

    const registration = await navigator.serviceWorker.ready;
    if (!registration.periodicSync) return false;

    await registration.periodicSync.unregister('periodic-location-update');
    console.log('[PeriodicSync] ℹ️ Periodic location sync unregistered');
    return true;
  } catch (error) {
    console.error('[PeriodicSync] Error unregistering:', error);
    return false;
  }
}

/**
 * Setup listener for periodic sync messages from service worker
 * Called when service worker sends PERIODIC_LOCATION_SYNC_REQUEST
 */
export function setupPeriodicSyncListener(onSync: (detail: any) => void): void {
  if (!('serviceWorker' in navigator)) return;

  navigator.serviceWorker.addEventListener('message', (event) => {
    const message = event.data;

    if (message.type === 'PERIODIC_LOCATION_SYNC_REQUEST') {
      console.log('[PeriodicSync-Client] Received sync request from service worker:', message);
      onSync(message);
    }
  });
}
