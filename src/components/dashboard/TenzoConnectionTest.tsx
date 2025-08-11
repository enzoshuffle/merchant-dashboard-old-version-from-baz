import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { tenzoDataService } from '@/utils/tenzoDataService';

export const TenzoConnectionTest: React.FC = () => {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [locations, setLocations] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const testConnection = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const connected = await tenzoDataService.testConnection();
      setIsConnected(connected);
      
      if (connected) {
        const availableLocations = await tenzoDataService.getAvailableLocations();
        setLocations(availableLocations);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection test failed');
      setIsConnected(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    testConnection();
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

          <Button 
            onClick={testConnection} 
            disabled={loading}
            variant="outline"
          >
            {loading ? 'Testing...' : 'Test Connection'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
