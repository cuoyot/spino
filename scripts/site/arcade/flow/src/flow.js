// SPDX-License-Identifier: GPL-3.0-only
import {Game, difficulty} from './engine.js';
import {eligibleJingles} from './jingles.js';

// Flow is an opt-in playtest. Keep the written pulse a quarter note so
// crossing a level cannot double the speed of a familiar pattern.
const startingBpm = {1: 36, 3: 48, 5: 64, 6: 80};
export function flowDifficulty(level, bpm = startingBpm[level]) {
  const pitchLevel = bpm >= 68 ? 6 : bpm >= 48 ? 5 : 3;
  return {beats: 1, bpm, pitches: difficulty(pitchLevel).pitches,
    window: Math.max(460, 700 - (bpm - 36) * 4)};
}

// Separate timing changes so the playtest can measure their effect alone.
export class TimingGame extends Game {
  restAt(time = this.time) {
    const rest = super.restAt(time);
    const next = this.notes[0];
    if (rest && !rest.positionTo && next &&
        (next.at > rest.end || time >= rest.end - next.earlyWindow)) return;
    return rest;
  }

  // A tap for a just-expired pitch must not fail (or steal) the next note,
  // even when a render frame already expired the old one.
  isLateEcho(midi, next) {
    const old = this.lastExpired;
    return old?.midi === midi && this.time <= old.at + old.lateWindow + 120
      && this.time < next.at - 100;
  }
}

export class FlowGame extends TimingGame {
  cleanHits = 0;
  tunesCompleted = 0;
  endedAt = null;
  recent = [];
  played = new Set();

  settings() {
    return flowDifficulty(this.startLevel, this.tempo);
  }

  // The six-second lookahead can extend into the next tune. Take one
  // reading when its bridge is queued, never retime notes already on screen.
  chooseJingle(eligible) {
    const moved = this.rangeIndex !== (this.previousRange ?? 0);
    this.previousRange = this.rangeIndex;
    const {bpm} = this.settings();
    if (this.lastJingle && this.recent.length >= 12) {
      const errors = this.errors();
      const step = errors >= 3 ? -6 : errors <= 1 && !moved ? 4 : 0;
      this.tempo = Math.min(96, Math.max(32, bpm + step));
    }

    // Shuffle without replacement. Give a new hand position a familiar
    // tune and avoid following the long Birthday notes with the fast dance.
    // If the player slowed down, stay inside the smaller pitch pool. On
    // the way up, wait a tune before using the newly available pitches.
    const poolAtTempo = this.tempo < bpm ? eligibleJingles(this.settings().pitches) : eligible;
    const available = poolAtTempo.filter(j => {
      if (j === this.lastJingle) return false;
      if (j.id === 'birthday') return !moved && this.lastJingle && this.tempo >= 68;
      if (j.id === 'tarantella') return !moved && this.tempo >= 60
        && this.lastJingle?.id !== 'birthday';
      return true;
    });
    let pool = available.filter(j => !this.played.has(j.id));
    if (!pool.length) {
      this.played.clear();
      pool = available;
    }
    const jingle = pool[Math.floor(this.random() * pool.length)];
    this.played.add(jingle.id);
    return jingle;
  }

  canSwitchRange() {
    return super.canSwitchRange() && this.settings().bpm >= 52 && this.errors() <= 2;
  }

  errors() { return this.recent.filter(hit => !hit).length; }

  finishAttempt(clean, note) {
    const oldLimit = this.mistakeLimit();
    this.attempted++;
    this.meterReset = this.mistakeLimit() < oldLimit;
    if (this.meterReset) this.mistakes = 0;
    if (clean) this.cleanHits++;
    if (this.over) this.endedAt = this.time;
    this.recent.push(clean);
    if (this.recent.length > 20) this.recent.shift();
    if (!note?.phrase || note.phrase.index !== note.phrase.total) return;
    this.tunesCompleted++;
  }

  mistakeLimit() {
    const floor = this.startLevel === 1 ? 4 : this.startLevel === 3 ? 3 : 2;
    return Math.max(floor, super.mistakeLimit());
  }

  // Keep the half-mistake credit in the meter, never in gold-heart durability.
  recover({before}) {
    if (this.meterReset) {
      // Correcting the last note of a protection phase cannot carry old
      // mistakes into a meter that has already been cleared.
      Object.assign(this, before, {mistakes: 0});
    } else if (before.mistakes + .5 < this.mistakeLimit()) {
      Object.assign(this, before, {mistakes: before.mistakes + .5});
    }
  }
}
