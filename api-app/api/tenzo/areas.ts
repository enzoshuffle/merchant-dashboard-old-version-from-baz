import { tenzoGet } from '../../server-lib/tenzo';

export default async function handler(_req: any, res: any) {
  try {
    // Path aligned to spec; adjust if the spec shows a different base path
    // Per OpenAPI: /public/v1/general/areas/
    const data = await tenzoGet('/public/v1/general/areas/');
    res.status(200).json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
}


