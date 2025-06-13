import { CacheBuster } from "@/components/cache-buster";

export default function CacheManagement() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 p-6">
      <div className="container mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">
            Site Performance & Cache Management
          </h1>
          <p className="text-gray-300">
            Resolve loading issues and ensure optimal performance for Purvice.com
          </p>
        </div>
        <CacheBuster />
      </div>
    </div>
  );
}