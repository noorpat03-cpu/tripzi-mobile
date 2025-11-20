import { useState, useEffect } from 'react';
import { X, Share, Plus, Bell } from 'lucide-react';
import { Card } from './ui/card';
import { Button } from './ui/button';

export function IOSPWAPrompt() {
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    // Detect if user is on iOS Safari (not PWA)
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isInStandaloneMode = ('standalone' in window.navigator) && (window.navigator as any).standalone;
    const hasSeenPrompt = localStorage.getItem('ios-pwa-prompt-dismissed');
    
    // Show prompt if:
    // 1. User is on iOS
    // 2. Not already in PWA mode
    // 3. Haven't dismissed the prompt before
    if (isIOS && !isInStandaloneMode && !hasSeenPrompt) {
      // Show after 5 seconds to not be intrusive
      const timer = setTimeout(() => setShowPrompt(true), 5000);
      return () => clearTimeout(timer);
    }
  }, []);

  const dismissPrompt = () => {
    setShowPrompt(false);
    localStorage.setItem('ios-pwa-prompt-dismissed', 'true');
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 animate-in slide-in-from-bottom-5">
      <Card className="bg-gradient-to-r from-blue-600 to-cyan-600 text-white border-0 shadow-2xl">
        <div className="p-4">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              <h3 className="font-semibold text-base">Get Real-Time Notifications</h3>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0 text-white hover:bg-white/20"
              onClick={dismissPrompt}
              data-testid="button-dismiss-ios-prompt"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          
          <p className="text-sm text-white/90 mb-4">
            Install Tripzi to get instant location updates instead of email notifications!
          </p>
          
          <div className="bg-white/10 rounded-lg p-3 mb-4 space-y-2">
            <div className="flex items-center gap-3 text-sm">
              <div className="flex items-center justify-center w-6 h-6 bg-white/20 rounded-full text-xs font-bold">
                1
              </div>
              <div className="flex items-center gap-1">
                Tap the <Share className="h-4 w-4 mx-1" /> Share button below
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <div className="flex items-center justify-center w-6 h-6 bg-white/20 rounded-full text-xs font-bold">
                2
              </div>
              <div className="flex items-center gap-1">
                Select <Plus className="h-4 w-4 mx-1" /> Add to Home Screen
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <div className="flex items-center justify-center w-6 h-6 bg-white/20 rounded-full text-xs font-bold">
                3
              </div>
              <span>Launch Tripzi from your home screen</span>
            </div>
          </div>
          
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="flex-1 bg-white text-blue-600 hover:bg-white/90"
              onClick={dismissPrompt}
              data-testid="button-remind-later"
            >
              Remind Me Later
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="flex-1 bg-white text-blue-600 hover:bg-white/90"
              onClick={() => {
                dismissPrompt();
                // Save that user has been informed
                localStorage.setItem('ios-pwa-install-explained', 'true');
              }}
              data-testid="button-got-it"
            >
              Got It!
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
