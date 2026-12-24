// Furrow in 3D: the same farm and the same golf as furrow.html, in a valley you can stand in. Both pages share one save.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DragLayer } from '../village/ui/drag';
import { Furrow } from '../furrow/Page';
import { LEVELS, keepLevel, readLevel, type Level } from './engine/quality';
import { World3D } from './World3D';
import './furrow3d.css';

const NAMES: Record<Level, string> = { auto: 'Auto', high: 'High', low: 'Low' };
function Graphics() {
  const [level] = useState(readLevel);
  return <div className="f3-graphics" role="group" aria-label="Graphics"><span>Graphics</span>{LEVELS.map(name =>
    <button key={name} type="button" className={`fw-button${name === level ? ' is-main' : ''}`} aria-pressed={name === level} onClick={() => { if (name === level) return; keepLevel(name); const url = new URL(location.href); url.searchParams.delete('fx'); location.replace(url); }}>{NAMES[name]}</button>)}</div>;
}
createRoot(document.getElementById('root')!).render(<DragLayer><Furrow World={World3D} look=" is-3d" fanfare={5200} settings={<Graphics />} /></DragLayer>);
