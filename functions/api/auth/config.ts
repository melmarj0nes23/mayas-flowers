import { jsonOk, type PagesFunction } from '../../lib/cloudflare';

export const onRequestGet: PagesFunction = async (context) => {
  const rawKey =
    context.env.VITE_CLERK_PUBLISHABLE_KEY?.trim() ||
    context.env.CLERK_PUBLISHABLE_KEY?.trim() ||
    '';

  // Only ever return valid Clerk publishable keys (pk_*), never secret keys
  const clerkPublishableKey = rawKey.startsWith('pk_') ? rawKey : null;

  return jsonOk({
    clerkPublishableKey,
  });
};
