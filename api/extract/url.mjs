import { handleApiRequest } from '../../server/apiHandler.mjs';

export default async function handler(req, res) {
  req.url = '/api/extract/url';
  await handleApiRequest(req, res);
}
