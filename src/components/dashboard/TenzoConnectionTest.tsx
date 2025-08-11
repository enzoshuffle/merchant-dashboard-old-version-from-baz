import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export const TenzoConnectionTest: React.FC = () => {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [locations, setLocations] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authorizeUrl, setAuthorizeUrl] = useState<string | null>(null);

  const fetchLocations = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/tenzo/locations');
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Failed with ${res.status}`);
      }
      const data = await res.json();
      const names: string[] = (data?.data || data || []).map((l: any) => l.name ?? l);
      setLocations(names);
      setIsConnected(true);
    } catch (e) {
      setIsConnected(false);
      setLocations([]);
      // If unauthorized, surface the auth start link
      try {
        const startRes = await fetch('/api/auth/tenzo/start');
        if (startRes.ok) {
          const { authorizeUrl: url } = await startRes.json();
          if (url) setAuthorizeUrl(url);
        }
      } catch {}
      setError(e instanceof Error ? e.message : 'Connection test failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tenzo API Connection Test</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span>Status:</span>
            {isConnected === null ? (
              <Badge variant="secondary">Testing...</Badge>
            ) : isConnected ? (
              <Badge className="bg-green-100 text-green-800">Connected</Badge>
            ) : (
              <Badge className="bg-red-100 text-red-800">Failed</Badge>
            )}
          </div>

          {error && (
            <div className="text-red-600 text-sm">
              <p>Error: {error}</p>
            </div>
          )}

          {isConnected && locations.length > 0 && (
            <div>
              <h4 className="font-medium mb-2">Available Locations:</h4>
              <div className="flex flex-wrap gap-2">
                {locations.map((location) => (
                  <Badge key={location} variant="outline">
                    {location}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {!isConnected && authorizeUrl && (
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Not authorized with Tenzo yet.</p>
              <a href={authorizeUrl} target="_blank" rel="noreferrer">
                <Button>Authorize Tenzo</Button>
              </a>
              <div>
                <Button variant="outline" onClick={fetchLocations} disabled={loading}>
                  Refresh status
                </Button>
              </div>
            </div>
          )}

          <Button onClick={fetchLocations} disabled={loading} variant="outline">
            {loading ? 'Testing...' : 'Re-test Connection'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
