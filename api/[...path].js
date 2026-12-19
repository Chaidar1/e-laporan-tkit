import { handleRequest } from '../server.js';

// Catch-all Serverless Function Vercel: /api/* diteruskan ke handler yang sama dengan server lokal.
export default async function handler(req, res) {
  return handleRequest(req, res);
}
