import type { VercelRequest, VercelResponse } from '@vercel/node';
import { buildAuthorizeUrl } from '../../../api/_lib/tenzo';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  try {
    const authorizeUrl = buildAuthorizeUrl();
    res.status(200).json({ authorizeUrl });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
}


