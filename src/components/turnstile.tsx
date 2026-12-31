'use client';

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';

interface TurnstileApi {
    render(container: HTMLElement, options: Record<string, unknown>): string | undefined;
    remove(widgetId: string): void;
}

declare global {
    interface Window {
        turnstile?: TurnstileApi;
    }
}

export const BOT_CHECK_PENDING = 'The bot check hasn’t finished. Wait a moment, then try again.';

/** The widget keeps its current token in a hidden field inside the form. */
export function getTurnstileToken(form: HTMLFormElement): string {
    const token = new FormData(form).get('cf-turnstile-response');
    return typeof token === 'string' ? token : '';
}

/**
 * Cloudflare's bot check. Render it inside a <form>. A token works once, so
 * change `key` after each submission to get a new one.
 */
export default function Turnstile({ siteKey }: { siteKey: string }) {
    const container = useRef<HTMLDivElement>(null);
    const [ready, setReady] = useState(false);
    const [blocked, setBlocked] = useState(false);

    useEffect(() => {
        const api = window.turnstile;
        if (!ready || !api || !container.current) return;
        const id = api.render(container.current, { sitekey: siteKey, theme: 'dark', size: 'flexible' });
        return () => {
            if (id) api.remove(id);
        };
    }, [ready, siteKey]);

    return (
        // The widget needs 300px, a little more than the form has on small phones.
        <div className="mt-5 -mx-4 sm:mx-0">
            <Script
                src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
                onReady={() => setReady(true)}
                onError={() => setBlocked(true)}
            />
            {blocked ? (
                <p role="alert" className="px-4 sm:px-0 text-xs text-red-400 leading-relaxed">
                    ✗ The bot check couldn’t load. Turn off any ad blocker for this site, then reload the page.
                </p>
            ) : (
                <div ref={container} className="min-h-[65px]" />
            )}
        </div>
    );
}
