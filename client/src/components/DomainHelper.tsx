import { useState, useEffect } from 'react';
import { AlertCircle, Copy, CheckCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export function DomainHelper() {
  const [currentDomain, setCurrentDomain] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCurrentDomain(window.location.hostname);
  }, []);

  const copyDomain = async () => {
    try {
      await navigator.clipboard.writeText(currentDomain);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy domain:', err);
    }
  };

  if (!currentDomain.includes('repl.run')) {
    return null;
  }

  return (
    <Alert className="mb-6 border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-900/20">
      <AlertCircle className="h-4 w-4 text-yellow-600" />
      <AlertDescription className="text-sm">
        <div className="space-y-3">
          <p className="font-medium text-yellow-800 dark:text-yellow-200">
            Firebase Domain Authorization Required
          </p>
          <p className="text-yellow-700 dark:text-yellow-300">
            To enable authentication, add this domain to your Firebase console:
          </p>
          <div className="flex items-center gap-2 p-2 bg-white dark:bg-gray-800 rounded border">
            <code className="flex-1 text-sm font-mono text-gray-800 dark:text-gray-200">
              {currentDomain}
            </code>
            <Button
              variant="outline"
              size="sm"
              onClick={copyDomain}
              className="h-8"
            >
              {copied ? (
                <CheckCircle className="h-3 w-3 text-green-600" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </Button>
          </div>
          <p className="text-xs text-yellow-600 dark:text-yellow-400">
            Go to Firebase Console → Authentication → Settings → Authorized domains → Add domain
          </p>
        </div>
      </AlertDescription>
    </Alert>
  );
}