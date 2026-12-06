import type { CSSProperties } from 'react';
import { clockLabel, DAY_CYCLE_MINUTES } from '../rules/daylight';

export function TimeOfDayTrack({ minutes, daylight, onTime }: {
  minutes: number;
  daylight: number;
  onTime?: (minutes: number) => void;
}) {
  const end = DAY_CYCLE_MINUTES - 1;
  const position = Math.min(minutes, end);
  const label = clockLabel(minutes);
  const style = { '--dusk-position': `${100 * daylight / end}%`, '--clock-position': position / end } as CSSProperties;
  return onTime ? (
    <div className="vg-sun" style={style}>
      <input className="vg-time-scrubber" type="range" min={0} max={end} value={position}
        aria-label="Time of day" aria-valuetext={label} title="Drag to set the clock from dawn through the night" data-touch-hold
        onChange={event => onTime(event.currentTarget.valueAsNumber)} />
    </div>
  ) : (
    <div className="vg-sun" role="meter" aria-label="Time of day" aria-valuemin={0} aria-valuemax={end}
      aria-valuenow={position} aria-valuetext={label} style={style}>
      <i className="vg-time-marker" aria-hidden="true" />
    </div>
  );
}
