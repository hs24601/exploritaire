// Plays motions: keeps the time, calls each cue once, and hands every real thing its finished pose.
import { lay, placeOf, ready } from "./sample.js";
export class Player {
    motion;
    with_;
    /** Where it is. t runs on past the end of a part that waits, so a held picture can keep breathing. */
    place = { part: 0, t: 0 };
    /** Seconds since it started, waiting included. */ now = 0;
    over = false;
    speed;
    still;
    told = 0;
    spent = [];
    open = new Set();
    going = false;
    constructor(motion, with_ = {}) {
        this.motion = motion;
        this.with_ = with_;
        this.speed = with_.speed ?? 1;
        this.still = with_.still ?? false;
    }
    get part() { return ready(this.motion).parts[this.place.part].id; }
    /** Holding at the end of a part until next() is called. */
    get waiting() { const one = ready(this.motion).parts[this.place.part]; return !this.over && !!one.wait && this.place.t >= one.length; }
    /** Moves on by some seconds. A long gap tells every cue in it, in order. */
    tick(seconds) {
        if (this.over)
            return this;
        const { parts, length } = ready(this.motion);
        if (!this.going) {
            this.going = true;
            this.with_.onPart?.(parts[0].id);
            this.tell(0);
        }
        let left = Math.max(0, seconds) * this.speed, rounds = 0;
        this.now += left;
        for (;;) {
            const part = parts[this.place.part], to = this.place.t + left;
            if (to < part.length || part.wait) {
                this.place = { part: this.place.part, t: to };
                this.tell(to);
                return this;
            }
            this.tell(part.length);
            this.place = { part: this.place.part, t: part.length };
            left = to - part.length;
            if (!this.enter(this.place.part + 1)) {
                this.place = { part: parts.length - 1, t: part.length };
                return this;
            }
            // Away for many turns of a short loop: pick up in the last of them.
            if (this.place.part === 0 && length > 0 && ++rounds > 2)
                left %= length;
            if (length <= 0)
                return this;
        }
    }
    /** On to the next part. Cues not reached yet are told as late. False when there was nowhere to go. */
    next() { if (this.over)
        return false; this.tell(Infinity, true); return this.enter(this.place.part + 1); }
    /** Straight to the end: everything left is told as late, in order. */
    finish() { for (let guard = ready(this.motion).parts.length; guard > 0 && !this.over; guard--) {
        this.tell(Infinity, true);
        if (this.place.part === ready(this.motion).parts.length - 1) {
            this.place = { part: this.place.part, t: ready(this.motion).parts[this.place.part].length };
            this.end();
        }
        else
            this.enter(this.place.part + 1);
    } }
    /** Jumps somewhere without telling any cue: an editor's scrub bar. A number is seconds from the very start. */
    seek(to) {
        this.place = typeof to === 'number' ? placeOf(this.motion, to) : { ...to };
        const cues = ready(this.motion).cues[this.place.part];
        this.told = cues.filter(cue => cue.at <= this.place.t).length;
        this.open = new Set(cues.filter(cue => cue.for && cue.at <= this.place.t && cue.at + cue.for > this.place.t));
        this.over = false;
        this.going = true;
        return this;
    }
    /** Lasting cues that are under way: the beds and glows that should be on right now. */
    get lasting() { return [...this.open]; }
    /** Lays the motion over a frame, for now. */
    lay(frame, as) { return lay(frame, this.motion, this.place, { now: this.now, still: this.still, as, spent: this.spent }); }
    enter(part) {
        const { parts } = ready(this.motion);
        this.shut(Infinity);
        this.spent[this.place.part] = this.place.t;
        if (part >= parts.length) {
            if (!this.motion.loop) {
                this.end();
                return false;
            }
            part = 0;
            this.spent = [];
        }
        this.place = { part, t: 0 };
        this.told = 0;
        this.with_.onPart?.(parts[part].id);
        this.tell(0);
        return true;
    }
    end() { this.shut(Infinity); this.over = true; }
    tell(upTo, late = false) {
        const cues = ready(this.motion).cues[this.place.part];
        while (this.told < cues.length && cues[this.told].at <= upTo) {
            const cue = cues[this.told++];
            this.shut(cue.at, late);
            this.with_.onCue?.({ cue, when: 'start', late });
            if (cue.for)
                this.open.add(cue);
        }
        this.shut(upTo, late);
    }
    shut(upTo, late = false) { for (const cue of [...this.open].sort((a, b) => a.at + a.for - b.at - b.for))
        if (cue.at + cue.for <= upTo) {
            this.open.delete(cue);
            this.with_.onCue?.({ cue, when: 'end', late });
        } }
}
/** Everything that is playing, on any number of things. Two motions on one thing are joined before it is touched. */
export class Deck {
    bind;
    acts = [];
    names = new Map();
    things = new Map();
    count = 0;
    touched = new Set();
    constructor(bind) {
        this.bind = bind;
    }
    get size() { return this.acts.length; }
    /** cast says who plays each role. A role nobody plays is left out, which is not an error. */
    play(motion, cast, run = {}) {
        const owner = Object.values(cast)[0], before = run.slot ? this.acts.filter(act => act.run.slot === run.slot && act.owner === owner) : [];
        if (before.length) {
            this.acts = this.acts.filter(act => !before.includes(act));
            for (const act of before) {
                act.player.finish();
                act.close(true);
            }
        }
        const player = new Player(motion, run);
        let close;
        const done = new Promise(resolve => { close = resolve; }), entry = { player, cast, run, owner, close };
        this.acts.push(entry);
        this.acts.sort((a, b) => (a.run.over ?? 0) - (b.run.over ?? 0));
        const stop = () => { const i = this.acts.indexOf(entry); if (i >= 0)
            this.acts.splice(i, 1); close(player.over); };
        return { player, done, next: () => player.next(), finish: () => player.finish(), stop };
    }
    /** Moves everything on, then gives each thing one finished pose. */
    tick(seconds) {
        for (const act of [...this.acts])
            act.player.tick(seconds);
        const frame = {}, now = new Set();
        for (const act of this.acts) {
            // One that ended just now is drawn at its end once, unless it is a passing one.
            if (act.player.over && !act.run.keep)
                continue;
            act.player.lay(frame, role => { const thing = act.cast[role]; return thing ? this.nameOf(thing) : ''; });
        }
        delete frame[''];
        for (const [name, pose] of Object.entries(frame)) {
            const thing = this.things.get(name);
            now.add(thing);
            this.bind(thing, pose);
        }
        for (const thing of this.touched)
            if (!now.has(thing)) {
                this.bind(thing, {});
                this.names.forEach((name, one) => { if (one === thing) {
                    this.things.delete(name);
                    this.names.delete(one);
                } });
            }
        this.touched = now;
        this.acts = this.acts.filter(act => { if (!act.player.over)
            return true; act.close(true); return !!act.run.keep; });
    }
    /** Stops everything and puts everyone back as they were. */
    clear() { const acts = this.acts; this.acts = []; acts.forEach(act => act.close(false)); this.tick(0); }
    nameOf(thing) { let name = this.names.get(thing); if (!name) {
        name = `#${++this.count}`;
        this.names.set(thing, name);
        this.things.set(name, thing);
    } return name; }
}
