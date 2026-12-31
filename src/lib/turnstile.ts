// Cloudflare Turnstile: the bot check on sign-up and forgot-password.
//
// It is on only when both keys are set. With one missing, the form would show
// no widget while the API still demanded a token, so nobody could sign up.

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export const BOT_CHECK_FAILED = {
    message: 'We couldn’t confirm you’re not a bot. Please try again.',
};

function getKeys(): { siteKey: string; secret: string } | null {
    const siteKey = process.env.TURNSTILE_SITE_KEY?.trim();
    const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
    if (siteKey && secret) return { siteKey, secret };
    if (siteKey || secret) {
        console.error('[turnstile] only one of TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY is set, so the bot check is off');
    }
    return null;
}

/** The public key for the widget, or undefined when the bot check is off. */
export function getTurnstileSiteKey(): string | undefined {
    return getKeys()?.siteKey;
}

/**
 * Asks Cloudflare whether a token from the widget is genuine. Returns true when
 * the bot check is off, and false if Cloudflare can't be reached.
 */
export async function verifyTurnstile(token: unknown, ip: string): Promise<boolean> {
    const keys = getKeys();
    if (!keys) return true;
    // Real tokens are at most 2048 characters.
    if (typeof token !== 'string' || !token || token.length > 2048) return false;

    try {
        const res = await fetch(VERIFY_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                secret: keys.secret,
                response: token,
                ...(ip !== 'unknown' && { remoteip: ip }),
            }),
            signal: AbortSignal.timeout(5000),
        });
        const result = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
        if (result.success === true) return true;
        // Codes only. "invalid-input-secret" here means the Vercel key is wrong.
        console.warn('[turnstile] rejected:', result['error-codes']?.join(', ') ?? res.status);
        return false;
    } catch (err) {
        console.error('[turnstile] could not reach Cloudflare:', err);
        return false;
    }
}
