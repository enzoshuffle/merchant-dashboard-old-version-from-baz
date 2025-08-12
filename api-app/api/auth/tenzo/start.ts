export default function handler(_req: any, res: any) {
  res.status(400).json({ error: 'Authorization Code flow not supported. Use client credentials via resource endpoints.' });
}


