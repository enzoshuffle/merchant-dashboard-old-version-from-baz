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
    const { start_date, end_date, location, page, per_page } = req.query as Record<string, string | undefined>;
    if (!start_date || !end_date) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.status(400).json({ error: 'start_date and end_date are required (YYYY-MM-DD)' });
      return;
    }
    const data = await tenzoGet('/public/v1/sales/tickets/', {
      start_date,
      end_date,
      location,
      page: page ? Number(page) : undefined,
      per_page: per_page ? Number(per_page) : undefined,
    });
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.status(200).json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.status(500).json({ error: message });
  }
}


