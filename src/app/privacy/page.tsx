import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { ContactLink } from '@/components/legal-page';
import { OPERATOR } from '@/lib/legal';

export const metadata: Metadata = {
    title: 'Privacy Policy - Scheduler 2027',
    description: 'What Scheduler 2027 stores about you, why, who else handles it, and how to get it deleted.',
};

// Keep this true to the code: update it before adding any service or data that isn't listed.
export default function PrivacyPage() {
    return (
        <LegalPage title="Privacy Policy">
            <p>
                Scheduler 2027 (laviestellaire.com) is run by {OPERATOR}, called “we” on this page. We store what
                the calendar needs to work. We don’t show ads, sell or share your data for advertising, or track you
                across other sites.
            </p>

            <h2>What we store</h2>
            <ul>
                <li>
                    <strong>Your account:</strong> your name, your email address and your password. The password is
                    stored only as a one-way hash, so we can’t read it.
                </li>
                <li>
                    <strong>Your calendar:</strong> the events you add, including their times, categories, repeat
                    settings and details. If you import a calendar file, we save its events with their descriptions and
                    locations, but not the file.
                </li>
                <li>
                    <strong>Password resets:</strong> a hashed copy of your reset code and when it was requested. Codes
                    stop working after an hour.
                </li>
                <li>
                    <strong>IP addresses:</strong> we use them to block repeated sign-in, sign-up and password reset
                    attempts, and log the address when a sign-in fails. To count attempts, we store a scrambled code
                    made from your IP address or, for password resets, your email address. A code is used for up to an
                    hour, then cleared out. Our web host also logs the requests made to the site.
                </li>
                <li><strong>Emails you send us:</strong> your address and what you write, so we can reply.</li>
            </ul>
            <p>
                The visitor counter is a single total. It doesn’t record who visited.
            </p>

            <h2>How we use it</h2>
            <ul>
                <li>To sign you in and show you your calendar.</li>
                <li>To email you about your account, such as a password reset. We don’t send marketing email.</li>
                <li>
                    To keep the service safe. When someone signs up, we may get an email with their name, email
                    address and IP address, so we can spot fake accounts.
                </li>
            </ul>
            <p>
                Your events are not end-to-end encrypted, which means we could technically open them. We only do that
                if you ask us to fix a problem, or if the law requires it.
            </p>

            <h2>Who else handles it</h2>
            <p>These companies process data for us so the site can run:</p>
            <ul>
                <li><a href="https://supabase.com/privacy">Supabase</a> hosts the database with your account and calendar.</li>
                <li><a href="https://vercel.com/legal/privacy-policy">Vercel</a> hosts the website and its logs.</li>
                <li><a href="https://resend.com/legal/privacy-policy">Resend</a> delivers our emails.</li>
                <li>
                    <a href="https://www.cloudflare.com/turnstile-privacy-policy/">Cloudflare</a> checks that sign-ups
                    and password reset requests don’t come from bots. It sees your IP address and details about your
                    browser, and also uses them to improve its bot detection.
                </li>
                <li>
                    <a href="https://www.hostinger.com/legal/privacy-policy">Hostinger</a> and its email
                    partner <a href="https://titan.email/privacy-policy/">Titan</a> handle the messages you send
                    to <ContactLink />.
                </li>
            </ul>
            <p>
                They process data in the United States and in other places where they operate. We share data with
                anyone else only if the law requires it.
            </p>

            <h2>Voice input</h2>
            <p>
                The microphone button uses the speech recognition built into your browser. We never receive the audio,
                only the text once you save it. Some browsers, including Chrome, send the audio to their own servers to
                turn it into text. If you don’t want that, type instead.
            </p>

            <h2>Cookies and browser storage</h2>
            <p>
                We use only the cookies needed for signing in: one that keeps you signed in for up to 30 days after
                your last visit, and two that protect the sign-in form and return you to the right page. Your browser
                also remembers your theme, your sound setting and whether you’ve been counted as a visitor. “Reset
                Preferences” at the bottom of the site clears those three.
            </p>
            <p>
                There are no advertising or analytics cookies. Because we don’t track you across sites, browser “Do Not
                Track” signals don’t change anything here.
            </p>

            <h2>How long we keep it</h2>
            <p>
                We keep your account and calendar until you delete them. Events you delete are removed from our
                database right away. Logs are kept for a limited time set by our web host.
            </p>

            <h2>Your choices</h2>
            <ul>
                <li><strong>Delete events</strong> one at a time, or all at once with “Delete All Events” at the bottom of the calendar.</li>
                <li><strong>Delete your account</strong> by emailing <ContactLink /> from the address you signed up with. We’ll delete it, along with everything in it, within 30 days.</li>
                <li><strong>See, correct or get a copy</strong> of your data by emailing the same address.</li>
            </ul>
            <p>
                Everyone gets these choices, wherever they live. If you’re in the EU or UK, you can also object to how
                we use your data, ask us to limit it, or complain to your local data protection authority. There, our
                legal basis is our agreement with you for running your account and calendar, and our legitimate interest
                in keeping the service safe for IP addresses and sign-up alerts.
            </p>

            <h2>Children</h2>
            <p>
                Scheduler 2027 isn’t for children under 13, and we don’t knowingly collect their data. If you think a
                child has signed up, email us and we’ll delete the account.
            </p>

            <h2>Changes</h2>
            <p>
                If this policy changes, we’ll update this page and its date. If a change affects how we use data you’ve
                already given us, we’ll email you before it takes effect.
            </p>

            <h2>Contact</h2>
            <p>
                Questions go to {OPERATOR} at <ContactLink />. See also our <Link href="/terms">Terms of Service</Link>.
            </p>
        </LegalPage>
    );
}
