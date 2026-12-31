import { z } from 'zod';

// Every route that takes an email uses this, so an address typed with capitals
// at sign-up still matches at sign-in and password reset. The User.email lookup
// is case-sensitive, so the stored and searched forms have to agree.
export const emailSchema = z.string().trim().toLowerCase().email();
