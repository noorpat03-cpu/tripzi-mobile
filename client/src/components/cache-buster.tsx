import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RefreshCw, Globe, Server, Smartphone } from 'lucide-react';

export function CacheBuster() {
  const [clearing, setClearing] = useState(false);
  const [lastCleared, setLastCleared] = useState<string | null>(null);
  const [serviceWorkerStatus, setServiceWorkerStatus] = useState<string>('checking');

  useEffect(() => {
    checkServiceWorkerStatus();
  }, []);

  const checkServiceWorkerStatus = async () => {
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration) {
          setServiceWorkerStatus('active');
        } else {
          setServiceWorkerStatus('not-registered');
        }
      } catch (error) {
        setServiceWorkerStatus('error');
      }
    } else {
      setServiceWorkerStatus('not-supported');
    }
  };

  const clearAllCaches = async () => {
    setClearing(true);
    
    try {
      // Clear browser caches
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map(name => caches.delete(name)));
      }

      // Update service worker
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration) {
          if (registration.waiting) {
            registration.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
          registration.waiting?.postMessage({ type: 'CLEAR_CACHE' });
        }
      }

      // Clear server-side cache
      await fetch('/api/cache/clear', { method: 'POST' });

      setLastCleared(new Date().toLocaleString());
      
      // Force page reload after cache clearing
      setTimeout(() => {
        window.location.reload();
      }, 1000);

    } catch (error) {
      console.error('Cache clearing error:', error);
    } finally {
      setClearing(false);
    }
  };

  const forceHardRefresh = () => {
    // Clear session storage and local storage
    sessionStorage.clear();
    localStorage.clear();
    
    // Force hard refresh
    window.location.reload();
  };

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RefreshCw className="h-5 w-5" />
          Cache Management
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <Globe className="h-4 w-4" />
          <AlertDescription>
            If Purvice.com isn't loading properly, clear all caches to ensure the latest version is served.
          </AlertDescription>
        </Alert>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <Server className="h-8 w-8 mx-auto mb-2 text-blue-600" />
            <h3 className="font-medium">Server Cache</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">Backend data cache</p>
          </div>
          
          <div className="text-center p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <Globe className="h-8 w-8 mx-auto mb-2 text-green-600" />
            <h3 className="font-medium">Browser Cache</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">Static assets & pages</p>
          </div>
          
          <div className="text-center p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <Smartphone className="h-8 w-8 mx-auto mb-2 text-purple-600" />
            <h3 className="font-medium">Service Worker</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">Status: {serviceWorkerStatus}</p>
          </div>
        </div>

        <div className="space-y-3">
          <Button 
            onClick={clearAllCaches} 
            disabled={clearing}
            className="w-full"
            size="lg"
          >
            {clearing ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Clearing All Caches...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4 mr-2" />
                Clear All Caches & Reload
              </>
            )}
          </Button>

          <Button 
            onClick={forceHardRefresh}
            variant="outline"
            className="w-full"
          >
            Force Hard Refresh
          </Button>
        </div>

        {lastCleared && (
          <div className="text-center text-sm text-gray-600 dark:text-gray-400">
            Last cleared: {lastCleared}
          </div>
        )}

        <div className="text-sm text-gray-600 dark:text-gray-400 space-y-2">
          <p className="font-medium">Manual Cache Clearing Steps:</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Chrome/Edge: Ctrl+Shift+Del → Clear browsing data</li>
            <li>Firefox: Ctrl+Shift+Del → Clear recent history</li>
            <li>Safari: Cmd+Option+E → Empty caches</li>
            <li>Mobile: Settings → Clear browser data</li>
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}