// One heartbeat for a whole page. Everything that moves asks it for time, so a page has one animation loop however many things are on it,
// stops when it is hidden, can be slowed or frozen for a blow, and can be stepped by hand in a test.
/** A frame longer than this counts as this long, so nothing leaps after a pause. */
const LONGEST = 0.1;
export function createLoop(raf, page = typeof document === 'undefined' ? null : document) {
    const ask = raf ?? (typeof requestAnimationFrame === 'undefined' ? undefined : run => requestAnimationFrame(run));
    let all = [], now = 0, last = -1, going = false, asked = false, freeze = 0;
    const spent = new Float32Array(120);
    let count = 0;
    function advance(real) {
        let dt = Math.min(LONGEST, real) * loop.speed;
        if (freeze > 0) {
            const held = Math.min(freeze, dt);
            freeze -= held;
            dt -= held;
        }
        now += dt;
        for (const one of [...all]) {
            one.owed += dt;
            one.owedReal += real;
            if (one.owedReal + 1e-4 < one.gap)
                continue;
            const beat = { dt: one.owed, now, real: one.owedReal };
            one.owed = one.owedReal = 0;
            one.run(beat);
        }
    }
    function frame(ms) {
        asked = false;
        if (!going || loop.manual)
            return;
        if (last >= 0) {
            const real = Math.max(0, (ms - last) / 1000);
            if (real < 1)
                spent[count++ % spent.length] = real;
            advance(real);
        }
        last = ms;
        want();
    }
    function want() { if (!asked && going && !loop.manual && all.length && ask && !page?.hidden) {
        asked = true;
        ask(frame);
    } }
    page?.addEventListener('visibilitychange', () => { last = -1; want(); });
    const loop = {
        /** Rate of time for everything: 0.5 is half speed. */ speed: 1,
        /** A test sets this and then calls step(): no frame comes by itself, so every run is the same. */ manual: false,
        /** Asks for time. Returns how to stop asking. */
        add(run, { order = 20, fps = 0 } = {}) {
            const one = { run, order, gap: fps ? 1 / fps : 0, owed: 0, owedReal: fps ? 1 / fps : 0 };
            all = [...all, one].sort((a, b) => a.order - b.order);
            if (!going) {
                going = true;
                last = -1;
            }
            want();
            return () => { all = all.filter(other => other !== one); if (!all.length) {
                going = false;
                last = -1;
            } };
        },
        /** Freezes everything for a moment: a blow landing. A second blow does not add to the first. */
        stop(seconds) { freeze = Math.max(freeze, seconds); },
        /** Moves on by hand, in even frames of a 60th. */
        step(seconds) { for (let left = seconds; left > 1e-6; left -= 1 / 60)
            advance(Math.min(left, 1 / 60)); },
        get now() { return now; },
        /** How the last two seconds went: the middle frame and the slow ones, in milliseconds. */
        get pace() { const list = [...spent.subarray(0, Math.min(count, spent.length))].sort((a, b) => a - b), at = (q) => list.length ? list[Math.min(list.length - 1, Math.floor(list.length * q))] * 1000 : 0; return { middle: at(0.5), slow: at(0.95), frames: list.length }; },
    };
    return loop;
}
/** The page's own. Everything on a page should use this one. */
export const loop = createLoop();
/** Gives ground when frames run late, and takes it back slowly. steps go from everything to the least. target is frames a second to hold. */
export function createPace(steps, { first = 0, target = 60, fixed = false } = {}) {
    let step = Math.min(first, steps.length - 1), late = 0, early = 0, settle = 1.5, falls = 0;
    return {
        get step() { return step; }, get now() { return steps[step]; },
        frame(real) {
            if (fixed || real > 0.4 || (settle -= real) > 0)
                return false;
            late = real > 1.25 / target ? late + real : Math.max(0, late - real * 0.7);
            early = real < 1.07 / target ? early + real : 0;
            if (late > 0.9 && step < steps.length - 1) {
                step++;
                falls++;
                late = early = 0;
                settle = 1;
                return true;
            }
            // It climbs back only while it has not fallen too often, so it does not swing.
            if (early > 12 && step > 0 && falls < 4) {
                step--;
                late = early = 0;
                settle = 1;
                return true;
            }
            return false;
        },
    };
}
/** The person has asked their system for less movement. */
export const wantsStill = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
