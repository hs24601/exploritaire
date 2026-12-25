// The Graphics choice in the menu, and how the scene is being drawn right now, so a slow or broken picture can be reported in numbers.
import { useEffect, useState } from 'react';
import { LEVELS, keepLevel, readLevel, report, type Level } from './engine/quality';

function Drawing() {
  const [, tick] = useState(0);
  useEffect(() => { const timer = setInterval(() => tick(n => n + 1), 500); return () => clearInterval(timer); }, []);
  return <p className="f3-report"><b>{Math.round(report.fps)}</b> frames a second, {report.full ? 'full' : 'light'} drawing at {report.wide} × {report.tall}<span>{report.chip}</span></p>;
}
const NAMES: Record<Level, string> = { auto: 'Auto', high: 'High', low: 'Low' };
export function Graphics() {
  const [level] = useState(readLevel);
  return <><div className="f3-graphics" role="group" aria-label="Graphics"><span>Graphics</span>{LEVELS.map(name =>
    <button key={name} type="button" className={`fw-button${name === level ? ' is-main' : ''}`} aria-pressed={name === level} onClick={() => { if (name === level) return; keepLevel(name); const url = new URL(location.href); url.searchParams.delete('fx'); location.replace(url); }}>{NAMES[name]}</button>)}</div><Drawing /></>;
}
