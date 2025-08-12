import { tenzoGet } from '../../server-lib/tenzo';

export default async function handler(req: any, res: any) {
  try {
    // If the spec requires area scoping, support optional area_id
    const areaId = (req.query.area_id as string) || undefined;
    const path = areaId ? `/areas/${areaId}/locations/` : '/locations/';
    const data = await tenzoGet(path);
    res.status(200).json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
}


