import { handleApiRequest } from '../server/apiHandler.mjs';

export default async function handler(req, res) {
  req.url = '/api/health';
  await handleApiRequest(req, res);
}
