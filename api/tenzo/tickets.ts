import type { VercelRequest, VercelResponse } from '@vercel/node';
import { tenzoGet } from '../../api/_lib/tenzo';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const { start_date, end_date, location, page, per_page } = req.query as Record<string, string | undefined>;
    if (!start_date || !end_date) {
      res.status(400).json({ error: 'start_date and end_date are required (YYYY-MM-DD)' });
      return;
    }
    const data = await tenzoGet('/tickets', {
      start_date,
      end_date,
      location,
      page: page ? Number(page) : undefined,
      per_page: per_page ? Number(per_page) : undefined,
    });
    res.status(200).json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
}


