import { tenzoGet } from '../../server-lib/tenzoApi';

export default async function handler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
    return;
  }
  try {
    // If the spec requires area scoping, support optional area_id
    const areaId = (req.query.area_id as string) || undefined;
    // Per OpenAPI: /public/v1/general/locations/ and /public/v1/general/areas/{id}/locations/
    const path = areaId
      ? `/public/v1/general/areas/${areaId}/locations/`
      : '/public/v1/general/locations/';
    const data = await tenzoGet(path);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.status(200).json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.status(500).json({ error: message });
  }
}


