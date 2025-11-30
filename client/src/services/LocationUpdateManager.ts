interface LocationFix {
  latitude: number;
  longitude: number;
  accuracy: number;
  speed: number | null;
  heading: number | null;
  altitude: number | null;
  timestamp: string;
  contextType: 'session' | 'journey' | 'trip';
  contextId: number | string;
  battery: number | null;
  isCharging: boolean | null;
  source: string;
}

class LocationUpdateManager {
  private watchId: number | null = null;
  private lastPosition: GeolocationPosition | null = null;
  private lastUpdateTime: number = 0;
  private isMoving: boolean = false;
  private currentThrottleInterval: number = 30000; // Start with 30s
  private isActive: boolean = false;
  private visibilityChangeHandler: (() => void) | null = null;

  constructor(
    private contextType: 'session' | 'journey' | 'trip',
    private contextId: number | string,
    private getAuthToken: () => Promise<string>,
    private onUpdate?: (fix: LocationFix) => void,
    private onError?: (error: string) => void
  ) {
    console.log(`[LocationUpdateManager] Initialized for ${contextType} ${contextId}`);
  }

  async start(): Promise<void> {
    if (this.isActive) {
      console.log('[LocationUpdateManager] Already active, skipping start');
      return;
    }

    console.log('[LocationUpdateManager] Starting GPS watch with high accuracy');
    
    if (!navigator.geolocation) {
      const error = 'Geolocation is not supported by this browser';
      console.error('[LocationUpdateManager]', error);
      this.onError?.(error);
      return;
    }

    this.isActive = true;
    this.lastUpdateTime = 0; // Reset to ensure first update is sent immediately

    // Request high-accuracy GPS tracking
    this.watchId = navigator.geolocation.watchPosition(
      this.handlePosition.bind(this),
      this.handleError.bind(this),
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );

    console.log('[LocationUpdateManager] GPS watch started with ID:', this.watchId);

    // Add Page Visibility API listener
    this.setupVisibilityListener();
  }

  private setupVisibilityListener(): void {
    this.visibilityChangeHandler = () => {
      if (document.visibilityState === 'visible') {
        console.log('[LocationUpdateManager] Tab became visible, sending immediate update');
        // Force immediate update when tab becomes visible
        if (this.lastPosition) {
          this.lastUpdateTime = 0; // Reset to force update
          this.handlePosition(this.lastPosition);
        }
      }
    };

    document.addEventListener('visibilitychange', this.visibilityChangeHandler);
    console.log('[LocationUpdateManager] Page visibility listener added');
  }

  private async handlePosition(position: GeolocationPosition): Promise<void> {
    if (!this.isActive) {
      console.log('[LocationUpdateManager] Received position but manager is inactive, ignoring');
      return;
    }

    const now = Date.now();
    const timeSinceLastUpdate = now - this.lastUpdateTime;

    // Calculate movement if we have a previous position
    if (this.lastPosition) {
      const speed = this.calculateSpeed(this.lastPosition, position);
      this.isMoving = speed > 1; // 1 m/s threshold (~3.6 km/h)
      console.log(`[LocationUpdateManager] Speed: ${speed.toFixed(2)} m/s, Moving: ${this.isMoving}`);
    }

    // Determine throttle interval based on movement and battery
    const batteryLevel = await this.getBatteryLevel();
    this.currentThrottleInterval = this.calculateThrottleInterval(batteryLevel);

    // Check if tab is visible - if so, use normal intervals
    // If tab is hidden, use 2x longer intervals (60s moving, 180s stationary)
    const isVisible = document.visibilityState === 'visible';
    const effectiveInterval = isVisible 
      ? this.currentThrottleInterval 
      : this.currentThrottleInterval * 2;

    console.log(`[LocationUpdateManager] Tab visible: ${isVisible}, Throttle interval: ${effectiveInterval}ms, Time since last: ${timeSinceLastUpdate}ms`);

    // Only send if throttle interval has passed
    if (timeSinceLastUpdate >= effectiveInterval) {
      await this.sendLocationUpdate(position);
      this.lastUpdateTime = now;
    } else {
      console.log(`[LocationUpdateManager] Skipping update (${timeSinceLastUpdate}ms < ${effectiveInterval}ms)`);
    }

    this.lastPosition = position;
  }

  private handleError(error: GeolocationPositionError): void {
    let errorMessage = 'Unknown GPS error';
    
    switch (error.code) {
      case error.PERMISSION_DENIED:
        errorMessage = 'Location permission denied by user';
        break;
      case error.POSITION_UNAVAILABLE:
        errorMessage = 'Location information unavailable';
        break;
      case error.TIMEOUT:
        errorMessage = 'Location request timed out';
        break;
    }

    console.error('[LocationUpdateManager] GPS error:', errorMessage, error.message);
    this.onError?.(errorMessage);
  }

  private calculateThrottleInterval(batteryLevel: number | null): number {
    // Battery saver mode
    if (batteryLevel !== null && batteryLevel < 20) {
      console.log(`[LocationUpdateManager] Low battery (${batteryLevel}%), using 120s interval`);
      return 120000; // 2 minutes when low battery
    }
    
    // Movement-based throttling
    if (this.isMoving) {
      console.log('[LocationUpdateManager] Moving, using 30s interval');
      return 30000; // 30 seconds when moving
    } else {
      console.log('[LocationUpdateManager] Stationary, using 90s interval');
      return 90000; // 90 seconds when stationary
    }
  }

  private async sendLocationUpdate(position: GeolocationPosition): Promise<void> {
    const batteryLevel = await this.getBatteryLevel();
    const isCharging = await this.isCharging();

    const fix: LocationFix = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy,
      speed: position.coords.speed,
      heading: position.coords.heading,
      altitude: position.coords.altitude,
      timestamp: new Date(position.timestamp).toISOString(),
      contextType: this.contextType,
      contextId: this.contextId,
      battery: batteryLevel,
      isCharging: isCharging,
      source: 'auto-update'
    };

    console.log('[LocationUpdateManager] Sending location update:', {
      lat: fix.latitude.toFixed(6),
      lng: fix.longitude.toFixed(6),
      accuracy: `${fix.accuracy.toFixed(1)}m`,
      speed: fix.speed !== null ? `${fix.speed.toFixed(2)} m/s` : 'null',
      battery: batteryLevel !== null ? `${batteryLevel}%` : 'unknown',
      contextType: fix.contextType,
      contextId: fix.contextId
    });

    try {
      const token = await this.getAuthToken();
      
      console.log('[LocationUpdateManager] Sending POST /api/location/update...');
      const response = await fetch('/api/location/update', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(fix)
      });

      console.log('[LocationUpdateManager] Response status:', response.status, response.statusText);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        console.error('[LocationUpdateManager] ❌ Server rejected update:', {
          status: response.status,
          error: errorData.error,
          contextType: fix.contextType,
          contextId: fix.contextId
        });
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const result = await response.json();
      console.log('[LocationUpdateManager] ✅ Server accepted update:', {
        fixId: result.fixId,
        timestamp: result.timestamp,
        message: result.message
      });
      
      this.onUpdate?.(fix);
    } catch (error) {
      console.error('[LocationUpdateManager] Update failed:', error);
      this.onError?.(error instanceof Error ? error.message : 'Unknown error');
    }
  }

  private async getBatteryLevel(): Promise<number | null> {
    try {
      if ('getBattery' in navigator) {
        const battery = await (navigator as any).getBattery();
        return Math.round(battery.level * 100);
      }
    } catch (error) {
      console.warn('[LocationUpdateManager] Battery API not available');
    }
    return null;
  }

  private async isCharging(): Promise<boolean | null> {
    try {
      if ('getBattery' in navigator) {
        const battery = await (navigator as any).getBattery();
        return battery.charging;
      }
    } catch (error) {
      console.warn('[LocationUpdateManager] Battery API not available');
    }
    return null;
  }

  private calculateSpeed(prev: GeolocationPosition, curr: GeolocationPosition): number {
    // Use coords.speed if available (more accurate on mobile devices)
    if (curr.coords.speed !== null && curr.coords.speed >= 0) {
      return curr.coords.speed;
    }

    // Calculate using Haversine formula
    const R = 6371000; // Earth radius in meters
    const lat1 = prev.coords.latitude * Math.PI / 180;
    const lat2 = curr.coords.latitude * Math.PI / 180;
    const deltaLat = (curr.coords.latitude - prev.coords.latitude) * Math.PI / 180;
    const deltaLon = (curr.coords.longitude - prev.coords.longitude) * Math.PI / 180;

    const a = Math.sin(deltaLat/2) * Math.sin(deltaLat/2) +
              Math.cos(lat1) * Math.cos(lat2) *
              Math.sin(deltaLon/2) * Math.sin(deltaLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const distance = R * c; // meters

    const timeDiff = (curr.timestamp - prev.timestamp) / 1000; // seconds
    
    if (timeDiff <= 0) return 0;
    
    return distance / timeDiff; // m/s
  }

  stop(): void {
    console.log('[LocationUpdateManager] Stopping GPS watch');
    
    this.isActive = false;

    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      console.log('[LocationUpdateManager] Cleared watch ID:', this.watchId);
      this.watchId = null;
    }

    // Remove visibility listener
    if (this.visibilityChangeHandler) {
      document.removeEventListener('visibilitychange', this.visibilityChangeHandler);
      this.visibilityChangeHandler = null;
      console.log('[LocationUpdateManager] Page visibility listener removed');
    }

    this.lastPosition = null;
    this.lastUpdateTime = 0;
    this.isMoving = false;
  }

  isRunning(): boolean {
    return this.isActive && this.watchId !== null;
  }

  /**
   * Force an immediate location update regardless of throttling.
   * Used by background sync and push notification handlers to ensure
   * location updates are sent even when the app is backgrounded.
   */
  async forceImmediateUpdate(): Promise<void> {
    if (!this.isActive) {
      console.log('[LocationUpdateManager] Cannot force update - manager is not active');
      return;
    }

    console.log('[LocationUpdateManager] 🔄 Forcing immediate location update...');
    
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          console.log('[LocationUpdateManager] ✅ Got fresh GPS fix for forced update');
          // Bypass throttling by sending directly
          await this.sendLocationUpdate(position);
          this.lastPosition = position;
          this.lastUpdateTime = Date.now();
          resolve();
        },
        (error) => {
          console.error('[LocationUpdateManager] ❌ Failed to get GPS for forced update:', error.message);
          // If we have a cached position, send that instead
          if (this.lastPosition) {
            console.log('[LocationUpdateManager] Using cached position for forced update');
            this.sendLocationUpdate(this.lastPosition).then(() => {
              this.lastUpdateTime = Date.now();
              resolve();
            });
          } else {
            resolve();
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 30000 // Allow slightly stale position for background updates
        }
      );
    });
  }
}

export default LocationUpdateManager;
