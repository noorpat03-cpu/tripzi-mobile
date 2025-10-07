import { useState, useEffect, useRef } from 'react';
import { X, Minimize2, Maximize2 } from 'lucide-react';

interface LogEntry {
  timestamp: number;
  type: string;
  message: string;
}

export function MobileDebugConsole() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Show on all devices for debugging
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    console.log('🐛 Debug Console Starting - User Agent:', navigator.userAgent);
    console.log('🐛 Is Mobile Detected:', isMobile);
    setIsVisible(true); // Show on all devices for now

    // if (!isMobile) return; // Commented out to show on all devices

    // Capture console.log
    const originalLog = console.log;
    const originalError = console.error;
    const originalWarn = console.warn;

    console.log = (...args) => {
      originalLog.apply(console, args);
      const message = args.map(arg => 
        typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
      ).join(' ');
      
      setLogs(prev => [...prev.slice(-50), { // Keep last 50 logs
        timestamp: Date.now(),
        type: 'log',
        message
      }]);
    };

    console.error = (...args) => {
      originalError.apply(console, args);
      const message = args.map(arg => 
        typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
      ).join(' ');
      
      setLogs(prev => [...prev.slice(-50), {
        timestamp: Date.now(),
        type: 'error',
        message
      }]);
    };

    console.warn = (...args) => {
      originalWarn.apply(console, args);
      const message = args.map(arg => 
        typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
      ).join(' ');
      
      setLogs(prev => [...prev.slice(-50), {
        timestamp: Date.now(),
        type: 'warn',
        message
      }]);
    };

    return () => {
      console.log = originalLog;
      console.error = originalError;
      console.warn = originalWarn;
    };
  }, []);

  useEffect(() => {
    // Auto-scroll to bottom when new logs arrive
    if (!isMinimized) {
      logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, isMinimized]);

  if (!isVisible) return null;

  return (
    <div
      className="fixed z-[9999] bg-black/95 text-white border border-gray-600 rounded-lg shadow-2xl font-mono text-xs"
      style={{
        bottom: isMinimized ? '10px' : '60px',
        right: '10px',
        width: isMinimized ? 'auto' : 'calc(100vw - 20px)',
        maxWidth: isMinimized ? 'auto' : '500px',
        height: isMinimized ? 'auto' : '300px',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-2 bg-gray-800 border-b border-gray-600 rounded-t-lg">
        <span className="font-semibold">🐛 Debug Console ({logs.length})</span>
        <div className="flex gap-2">
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            className="p-1 hover:bg-gray-700 rounded"
          >
            {isMinimized ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
          </button>
          <button
            onClick={() => setLogs([])}
            className="p-1 hover:bg-gray-700 rounded text-red-400"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Logs */}
      {!isMinimized && (
        <div className="overflow-y-auto h-[calc(100%-36px)] p-2 space-y-1">
          {logs.length === 0 ? (
            <div className="text-gray-500 text-center py-4">No logs yet...</div>
          ) : (
            logs.map((log, idx) => (
              <div
                key={idx}
                className={`p-1 rounded ${
                  log.type === 'error' ? 'bg-red-900/30 text-red-300' :
                  log.type === 'warn' ? 'bg-yellow-900/30 text-yellow-300' :
                  'bg-gray-800/50'
                }`}
              >
                <div className="text-gray-500 text-[10px]">
                  {new Date(log.timestamp).toLocaleTimeString()}
                </div>
                <div className="break-words whitespace-pre-wrap">
                  {log.message}
                </div>
              </div>
            ))
          )}
          <div ref={logsEndRef} />
        </div>
      )}
    </div>
  );
}
