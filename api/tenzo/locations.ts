import type { VercelRequest, VercelResponse } from '@vercel/node';
import { tenzoGet } from '../../api/_lib/tenzo';

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  try {
    const data = await tenzoGet('/locations');
    res.status(200).json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
}


