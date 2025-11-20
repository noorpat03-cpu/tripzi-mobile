export type FreshnessBand = 'live' | 'active' | 'recently' | 'idle';

export interface RelativeTimeResult {
  relativeTime: string;
  freshness: FreshnessBand;
  badgeVariant: 'default' | 'secondary' | 'outline' | 'destructive';
  badgeColor: string;
}

export function useRelativeTime(timestamp: string | Date | null | undefined, currentTime?: number): RelativeTimeResult {
  if (!timestamp) {
    return {
      relativeTime: 'Never',
      freshness: 'idle',
      badgeVariant: 'outline',
      badgeColor: 'text-gray-400 bg-gray-500/10'
    };
  }

  const date = new Date(timestamp);
  const now = currentTime ? new Date(currentTime) : new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  let relativeTime: string;
  let freshness: FreshnessBand;
  let badgeVariant: 'default' | 'secondary' | 'outline' | 'destructive';
  let badgeColor: string;

  if (diffSeconds < 30) {
    relativeTime = 'Live now';
    freshness = 'live';
    badgeVariant = 'default';
    badgeColor = 'text-green-400 bg-green-500/20 animate-pulse';
  } else if (diffMinutes < 5) {
    if (diffSeconds < 60) {
      relativeTime = `${diffSeconds}s ago`;
    } else {
      relativeTime = `${diffMinutes}m ago`;
    }
    freshness = 'active';
    badgeVariant = 'default';
    badgeColor = 'text-blue-400 bg-blue-500/20';
  } else if (diffMinutes < 60) {
    relativeTime = `${diffMinutes}m ago`;
    freshness = 'recently';
    badgeVariant = 'secondary';
    badgeColor = 'text-yellow-400 bg-yellow-500/20';
  } else if (diffHours < 24) {
    relativeTime = `${diffHours}h ago`;
    freshness = 'idle';
    badgeVariant = 'outline';
    badgeColor = 'text-orange-400 bg-orange-500/10';
  } else if (diffDays === 1) {
    relativeTime = 'Yesterday';
    freshness = 'idle';
    badgeVariant = 'outline';
    badgeColor = 'text-gray-400 bg-gray-500/10';
  } else if (diffDays < 7) {
    relativeTime = `${diffDays} days ago`;
    freshness = 'idle';
    badgeVariant = 'outline';
    badgeColor = 'text-gray-400 bg-gray-500/10';
  } else {
    relativeTime = date.toLocaleDateString(undefined, { 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    freshness = 'idle';
    badgeVariant = 'outline';
    badgeColor = 'text-gray-400 bg-gray-500/10';
  }

  return { relativeTime, freshness, badgeVariant, badgeColor };
}

export function getActiveParticipantsCount(participants: Array<{ lastUpdate?: string }>): {
  live: number;
  active: number;
  total: number;
  summary: string;
} {
  let live = 0;
  let active = 0;

  participants.forEach(p => {
    if (!p.lastUpdate) return;
    
    const diffMs = new Date().getTime() - new Date(p.lastUpdate).getTime();
    const diffSeconds = Math.floor(diffMs / 1000);
    const diffMinutes = Math.floor(diffSeconds / 60);

    if (diffSeconds < 30) {
      live++;
    } else if (diffMinutes < 5) {
      active++;
    }
  });

  const total = participants.length;
  let summary = '';

  if (live > 0) {
    summary = `${live} live now`;
    if (active > 0) summary += `, ${active} active`;
  } else if (active > 0) {
    summary = `${active} active`;
  } else if (total > 0) {
    summary = `${total} offline`;
  } else {
    summary = 'No participants';
  }

  return { live, active, total, summary };
}
