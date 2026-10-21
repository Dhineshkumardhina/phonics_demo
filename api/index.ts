/**
 * Root-level Vercel Serverless Function entry point.
 * Re-exports the handler from the actual app location.
 * Vercel requires serverless functions to be in the root /api directory.
 */
export { default } from '../viji/viji_kids_academy/api/index';
