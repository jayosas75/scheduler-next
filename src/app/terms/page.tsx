import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { ContactLink } from '@/components/legal-page';
import { OPERATOR } from '@/lib/legal';

export const metadata: Metadata = {
    title: 'Terms of Service - Scheduler 2027',
    description: 'The agreement between you and Scheduler 2027 when you use the calendar.',
};

export default function TermsPage() {
    return (
        <LegalPage title="Terms of Service">
            <p>
                These terms are an agreement between you and {OPERATOR} (“we”), who runs Scheduler 2027 at
                laviestellaire.com. By creating an account or using the site, you agree to them. If you don’t agree,
                please don’t use it.
            </p>

            <h2>Your account</h2>
            <ul>
                <li>You must be at least 13, or older if your country requires it to use online services on your own.</li>
                <li>Use an email address you control, since it’s the only way to reset your password.</li>
                <li>Keep your password private. You’re responsible for what happens in your account, so tell us if you think someone else has got in.</li>
            </ul>

            <h2>Your calendar is yours</h2>
            <p>
                You own everything you put in your calendar. You let us store, process and display it only so we can
                run the service for you. Our <Link href="/privacy">Privacy Policy</Link> explains how we handle it.
            </p>

            <h2>Fair use</h2>
            <p>Please don’t:</p>
            <ul>
                <li>break the law, or store or import content you have no right to use;</li>
                <li>try to get into other people’s accounts, or get around our security or limits;</li>
                <li>overload the site, or create accounts in bulk or with a script.</li>
            </ul>
            <p>If you find a security problem, please tell us privately at <ContactLink /> before telling anyone else.</p>

            <h2>Don’t rely on it for anything critical</h2>
            <p>
                Scheduler 2027 doesn’t send reminders. It can also have bugs, go offline or lose data, so don’t make it
                your only record of anything you can’t afford to miss, such as medical or legal dates. Keep your own
                copy of what matters. You can export your events as an .ics file, but a repeating event is exported only
                once, on its first day.
            </p>

            <h2>Price and changes to the service</h2>
            <p>
                Scheduler 2027 is free. We may add, change or remove features. If we ever charge for something, you’ll
                be asked first. If we shut the service down, we’ll aim to give you 30 days’ notice by email so you can
                export your events.
            </p>

            <h2>Ending things</h2>
            <p>
                You can stop at any time, and ask us to delete your account by emailing <ContactLink />. We can suspend
                or close an account that breaks these terms or puts the service or other people at risk. When we can,
                we’ll tell you why and give you a chance to export your events.
            </p>

            <h2>No warranty</h2>
            <p>
                <strong>
                    The service is provided “as is” and “as available”. As far as the law allows, we make no warranties
                    of any kind, express or implied, including merchantability, fitness for a particular purpose and
                    non-infringement. We don’t promise that it will be uninterrupted, secure or free of errors.
                </strong>
            </p>

            <h2>Limit on liability</h2>
            <p>
                <strong>
                    As far as the law allows, we aren’t liable for indirect, incidental, special or consequential
                    damages, or for lost data, profits or missed events. Our total liability for any claim about the
                    service is limited to US$50 or what you paid us in the past 12 months, whichever is more.
                </strong>
            </p>
            <p>
                Some places don’t allow these limits, so parts of them may not apply to you. Nothing here limits
                liability that can’t legally be limited.
            </p>

            <h2>Governing law</h2>
            <p>
                California law applies to these terms, and disputes go to the state or federal courts in California. If
                you’re a consumer living elsewhere, you keep any protections and the right to use local courts that your
                own law gives you.
            </p>

            <h2>Changes to these terms</h2>
            <p>
                If we change these terms, we’ll update this page and its date. For significant changes, we’ll email you
                before they take effect. If you keep using the service after that, the new terms apply.
            </p>

            <h2>Contact</h2>
            <p>Questions go to {OPERATOR} at <ContactLink />.</p>
        </LegalPage>
    );
}
