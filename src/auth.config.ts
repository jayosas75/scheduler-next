import type { NextAuthConfig } from 'next-auth';

// Route protection lives entirely in src/middleware.ts.
// This config is kept minimal — pages and providers only.
// Do NOT add route-guard logic here; having two sources of truth
// for redirects causes double-redirect races on some Next.js versions.
export const authConfig = {
  pages: {
    signIn: '/login',
  },
  callbacks: {
    // Let middleware.ts decide who can access what. Returning true here means
    // NextAuth won't block any request on its own; the wrapper in middleware
    // handles all redirects.
    authorized() {
      return true;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
