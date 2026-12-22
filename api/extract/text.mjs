import { handleApiRequest } from '../../server/apiHandler.mjs';

export default async function handler(req, res) {
  req.url = '/api/extract/text';
  await handleApiRequest(req, res);
}
