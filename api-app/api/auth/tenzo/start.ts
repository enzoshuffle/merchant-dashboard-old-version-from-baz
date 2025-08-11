import { buildAuthorizeUrl } from '../../../server-lib/tenzo';

export default function handler(_req: any, res: any) {
  try {
    const authorizeUrl = buildAuthorizeUrl();
    res.status(200).json({ authorizeUrl });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
}


