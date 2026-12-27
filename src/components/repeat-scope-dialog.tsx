'use client';

import { useLayoutEffect, useRef } from 'react';
import { clsx } from 'clsx';

/** Which days of a repeating event a change applies to. */
export type RepeatScope = 'one' | 'all' | 'following';

export interface ScopeOption {
    scope: RepeatScope;
    label: string;
    detail: string;
}

interface RepeatScopeDialogProps {
    title: string;
    message: string;
    options: ScopeOption[];
    danger?: boolean;
    /** Called with the choice, or null if the person backs out. */
    onAnswer: (scope: RepeatScope | null) => void;
}

/** Mounted only while open. */
export default function RepeatScopeDialog({ title, message, options, danger = false, onAnswer }: RepeatScopeDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        dialog?.showModal();
        return () => dialog?.close(); // hands focus back to the button that opened it
    }, []);

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby="repeat-scope-title"
            aria-describedby="repeat-scope-message"
            onCancel={(e) => { e.preventDefault(); onAnswer(null); }}
            className="glow m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border-2 border-cyan-500/40 bg-black p-5 text-cyan-100 [color-scheme:dark] backdrop:bg-black/80 backdrop:backdrop-blur-sm motion-safe:animate-in motion-safe:zoom-in-95 motion-safe:duration-200"
        >
            <h3 id="repeat-scope-title" className="text-lg font-black uppercase tracking-widest text-cyan-400">{title}</h3>
            <p id="repeat-scope-message" className="mt-2 break-words text-sm text-cyan-100/80">{message}</p>

            <div className="mt-5 space-y-2">
                {options.map(o => (
                    <button
                        key={o.scope}
                        type="button"
                        onClick={() => onAnswer(o.scope)}
                        className={clsx(
                            'block w-full rounded-lg border px-4 py-3 text-left transition-colors',
                            danger
                                ? 'border-red-500/40 text-red-300 hover:border-red-400 hover:bg-red-500/10'
                                : 'border-cyan-500/40 text-cyan-300 hover:border-cyan-400 hover:bg-cyan-500/10',
                        )}
                    >
                        <span className="block text-sm font-bold">{o.label}</span>
                        <span className="block text-xs text-cyan-100/60">{o.detail}</span>
                    </button>
                ))}
            </div>

            <button
                type="button"
                onClick={() => onAnswer(null)}
                className="mt-3 w-full rounded-lg px-4 py-2 text-sm font-bold text-cyan-400 transition-colors hover:bg-cyan-500/10"
            >
                Cancel
            </button>
        </dialog>
    );
}
