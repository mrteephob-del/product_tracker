import { handleApiRequest } from '../../server/apiHandler.mjs';

export default async function handler(req, res) {
  req.url = '/api/integrations/sheets';
  await handleApiRequest(req, res);
}
