import { handleRequest } from '../server.js';

// Entrypoint Serverless Function Vercel untuk semua route /api/*
export default async function handler(req, res) {
  return handleRequest(req, res);
}
