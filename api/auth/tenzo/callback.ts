import type { VercelRequest, VercelResponse } from '@vercel/node';
import { exchangeCodeForTokens } from '../../../api/_lib/tenzo';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const code = (req.query.code as string) || '';
    if (!code) {
      res.status(400).json({ error: 'Missing code' });
      return;
    }
    await exchangeCodeForTokens(code);
    res.status(200).send('Tenzo auth complete. You can close this tab.');
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).send(`Auth failed: ${message}`);
  }
}


