// Environment variable validation for provider system
// Ensures proper configuration of Mapbox and Nominatim providers

interface ProviderEnvironment {
  mapbox: {
    enabled: boolean;
    token?: string;
    errorMessage?: string;
  };
  nominatim: {
    enabled: boolean;
    userAgent: string;
  };
  status: 'healthy' | 'degraded' | 'limited';
  warnings: string[];
}

export function validateProviderEnvironment(): ProviderEnvironment {
  const warnings: string[] = [];
  const environment: ProviderEnvironment = {
    mapbox: { enabled: false },
    nominatim: { enabled: true, userAgent: 'Purvice-Travel-Platform/1.0' },
    status: 'limited',
    warnings
  };

  // Validate Mapbox configuration
  const mapboxToken = process.env.MAPBOX_ACCESS_TOKEN;
  if (mapboxToken) {
    if (mapboxToken.startsWith('pk.') && mapboxToken.length > 50) {
      environment.mapbox = {
        enabled: true,
        token: mapboxToken.substring(0, 15) + '...' // Only log prefix for security
      };
      console.log('[EnvValidation] ✅ Mapbox configured successfully');
    } else {
      environment.mapbox = {
        enabled: false,
        errorMessage: 'Invalid Mapbox token format'
      };
      warnings.push('MAPBOX_ACCESS_TOKEN appears to be invalid (should start with pk. and be >50 chars)');
      console.warn('[EnvValidation] ⚠️  Invalid Mapbox token format');
    }
  } else {
    environment.mapbox = {
      enabled: false,
      errorMessage: 'Mapbox token not configured'
    };
    warnings.push('MAPBOX_ACCESS_TOKEN not configured - falling back to OpenStreetMap only');
    console.warn('[EnvValidation] ⚠️  MAPBOX_ACCESS_TOKEN not configured');
  }

  // Validate Nominatim configuration
  const nominatimUserAgent = process.env.NOMINATIM_USER_AGENT;
  if (nominatimUserAgent) {
    if (nominatimUserAgent.length >= 10 && nominatimUserAgent.includes('/')) {
      environment.nominatim = {
        enabled: true,
        userAgent: nominatimUserAgent
      };
      console.log(`[EnvValidation] ✅ Nominatim configured with user agent: ${nominatimUserAgent}`);
    } else {
      warnings.push('NOMINATIM_USER_AGENT should follow format "AppName/Version" (e.g., "Purvice-Travel-Platform/1.0")');
      environment.nominatim.userAgent = 'Purvice-Travel-Platform/1.0'; // Use default
      console.warn('[EnvValidation] ⚠️  Invalid NOMINATIM_USER_AGENT format, using default');
    }
  } else {
    console.log('[EnvValidation] ℹ️  Using default NOMINATIM_USER_AGENT: Purvice-Travel-Platform/1.0');
  }

  // Determine overall system status
  if (environment.mapbox.enabled) {
    environment.status = warnings.length > 0 ? 'degraded' : 'healthy';
  } else {
    environment.status = 'limited';
    warnings.push('Running in limited mode - only OpenStreetMap geocoding available (rate limited)');
  }

  return environment;
}

export function logProviderStatus(): void {
  const env = validateProviderEnvironment();
  
  console.log('\n🔧 Provider System Status:');
  console.log(`   Overall Status: ${env.status.toUpperCase()}`);
  console.log(`   Mapbox Provider: ${env.mapbox.enabled ? '✅ Enabled' : '❌ Disabled'}`);
  console.log(`   Nominatim Provider: ${env.nominatim.enabled ? '✅ Enabled' : '❌ Disabled'}`);
  
  if (env.warnings.length > 0) {
    console.log('\n⚠️  Configuration Warnings:');
    env.warnings.forEach(warning => console.log(`   • ${warning}`));
  }

  if (env.status === 'healthy') {
    console.log('\n🎉 All providers configured correctly!');
    console.log('   • Primary: Mapbox (100k free requests/month)');
    console.log('   • Fallback: OpenStreetMap Nominatim');
    console.log('   • Caching: TTL-based (24h geocoding, 6h POI)');
  } else if (env.status === 'degraded') {
    console.log('\n⚡ System running with some issues - check warnings above');
  } else {
    console.log('\n🚨 Limited functionality mode:');
    console.log('   • Only OpenStreetMap geocoding available');
    console.log('   • Rate limited to 1 request/second');
    console.log('   • To enable Mapbox: Set MAPBOX_ACCESS_TOKEN environment variable');
  }
  
  console.log(''); // Add spacing
}

export function getProviderCapabilities(): { geocoding: string[], poi: string[] } {
  const env = validateProviderEnvironment();
  
  const geocoding = ['OpenStreetMap Nominatim'];
  const poi = ['Static Fallback Data'];
  
  if (env.mapbox.enabled) {
    geocoding.unshift('Mapbox'); // Add to front as primary
    poi.unshift('Mapbox POI'); // Add to front as primary
  }
  
  return { geocoding, poi };
}

export function isProviderHealthy(): boolean {
  const env = validateProviderEnvironment();
  return env.status === 'healthy' || env.status === 'degraded';
}

export function requireMapboxOrFail(): void {
  const env = validateProviderEnvironment();
  if (!env.mapbox.enabled) {
    throw new Error('Mapbox provider required but not configured. Please set MAPBOX_ACCESS_TOKEN environment variable.');
  }
}

// Environment setup recommendations
export function getSetupRecommendations(): string[] {
  const env = validateProviderEnvironment();
  const recommendations: string[] = [];
  
  if (!env.mapbox.enabled) {
    recommendations.push('Get a free Mapbox account at https://account.mapbox.com/');
    recommendations.push('Create an access token and set MAPBOX_ACCESS_TOKEN environment variable');
    recommendations.push('Mapbox provides 100k free requests/month vs Google Places 10k');
  }
  
  if (!env.nominatim.userAgent.includes('Purvice')) {
    recommendations.push('Set NOMINATIM_USER_AGENT to identify your application (e.g., "Purvice-Travel-Platform/1.0")');
    recommendations.push('This helps OpenStreetMap identify traffic from your application');
  }
  
  return recommendations;
}