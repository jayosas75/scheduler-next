import Link from 'next/link';
import { CONTACT_EMAIL, EFFECTIVE_DATE } from '@/lib/legal';

/** Shared layout for the Privacy and Terms pages: plain, readable text first. */
export default function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div className="min-h-screen bg-black px-5 py-10 sm:py-16">
            <div className="mx-auto max-w-2xl">
                <Link href="/" className="text-sm font-bold text-cyan-400 transition-colors hover:text-cyan-300">
                    ← Scheduler 2026
                </Link>
                <main
                    className={[
                        'mt-8 text-base leading-relaxed text-cyan-50/85',
                        '[&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-cyan-300',
                        '[&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_li]:marker:text-cyan-500',
                        '[&_strong]:font-bold [&_strong]:text-cyan-50',
                        '[&_a]:text-cyan-400 [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-cyan-300',
                    ].join(' ')}
                >
                    <h1 className="font-orbitron text-3xl font-black text-cyan-300 sm:text-4xl">{title}</h1>
                    <p className="text-sm text-cyan-100/60">Effective {EFFECTIVE_DATE}</p>
                    {children}
                </main>
            </div>
        </div>
    );
}

export function ContactLink() {
    return <a href={`mailto:${CONTACT_EMAIL}`} className="break-words">{CONTACT_EMAIL}</a>;
}
