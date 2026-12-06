import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cameraTelemetryJSON, captureCameraTelemetry } from '../../village/ui/cameraTelemetry';

/** Camera authoring tools stay behind the settings cog until requested. */
export function CameraSettings({ context, inline = false, children, onOpenChange }: {
  context: Record<string, unknown>; inline?: boolean; children?: ReactNode; onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false), [show, setShow] = useState(false);
  const [snapshot, setSnapshot] = useState(''), [status, setStatus] = useState('');
  const root = useRef<HTMLDivElement>(null), cog = useRef<HTMLButtonElement>(null);
  const output = useRef<HTMLTextAreaElement>(null), selecting = useRef(false);
  const latest = useRef(context); latest.current = context;
  const id = useId();
  useEffect(() => { onOpenChange?.(open); }, [open, onOpenChange]);
  const capture = () => cameraTelemetryJSON(captureCameraTelemetry(
    document.querySelector<HTMLElement>('.il-opening-screen, .il-app'), latest.current));
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); cog.current?.focus(); } };
    window.addEventListener('pointerdown', outside); window.addEventListener('keydown', escape);
    return () => { window.removeEventListener('pointerdown', outside); window.removeEventListener('keydown', escape); };
  }, [open]);
  useEffect(() => {
    if (!open || !show) return;
    const update = () => { if (!selecting.current) setSnapshot(capture()); };
    update(); const timer = setInterval(update, 200);
    return () => clearInterval(timer);
  }, [open, show]);
  const copy = async () => {
    const text = capture(); setSnapshot(text);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(text);
      setStatus('Copied camera telemetry');
    } catch {
      // Tailnet HTTP previews may not expose the secure-context Clipboard API.
      const temporary = document.createElement('textarea'); temporary.value = text;
      temporary.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.append(temporary);
      const previous = document.activeElement as HTMLElement | null;
      temporary.select(); let copied = false;
      try { copied = document.execCommand('copy'); } catch { /* Offer manual selection below. */ }
      temporary.remove(); previous?.focus();
      if (copied) setStatus('Copied camera telemetry');
      else {
        selecting.current = true; setShow(true); setStatus('Select the telemetry below to copy it.');
        requestAnimationFrame(() => { output.current?.focus(); output.current?.select(); });
      }
    }
  };
  return <div ref={root} className={`il-camera-settings${inline ? ' is-inline' : ''}`}>
    <button ref={cog} type="button" className="vg-iconbtn" aria-label="Settings" aria-expanded={open} aria-controls={id}
      onClick={() => { setOpen(value => !value); setStatus(''); }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="m9.5 3-.6 2.3-2 .9-2.1-.6-2.1 3.6 1.6 1.7v2.2l-1.6 1.7 2.1 3.6 2.1-.6 2 .9.6 2.3h4.2l.6-2.3 2-.9 2.1.6 2.1-3.6-1.6-1.7v-2.2l1.6-1.7-2.1-3.6-2.1.6-2-.9L13.7 3z" />
        <circle cx="11.6" cy="12" r="3.3" />
      </svg>
    </button>
    {open && <section id={id} className="il-camera-settings-panel" aria-label="Settings menu">
      <strong>Settings</strong>
      <label><input type="checkbox" checked={show} onChange={event => { selecting.current = false; setShow(event.target.checked); }} />Show camera telemetry</label>
      <button type="button" className="vg-btn is-small" onClick={copy}>Copy camera telemetry</button>
      {status && <span role="status">{status}</span>}
      {show && <textarea ref={output} aria-label="Camera telemetry JSON" readOnly value={snapshot} spellCheck={false}
        onFocus={() => { selecting.current = true; }} onBlur={() => { selecting.current = false; }} />}
      {children}
    </section>}
  </div>;
}
