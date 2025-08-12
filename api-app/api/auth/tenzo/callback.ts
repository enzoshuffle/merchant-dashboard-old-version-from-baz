export default async function handler(_req: any, res: any) {
  res.status(400).send('Authorization Code flow not supported. Use client credentials via resource endpoints.');
}


