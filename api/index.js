// Vercel: ყველა /api/... მოთხოვნა აქ მოდის (იხ. vercel.json).
import handler from '../handler.js';

export default async function (req, res) {
  const handled = await handler(req, res);
  if (!handled) { res.statusCode = 404; res.end(); }
}
