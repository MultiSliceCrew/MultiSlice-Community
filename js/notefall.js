import { still as stillQuery } from './settings.js';
import { Atlas } from './atlas.js';

const NOTES = 'gameplay/notestyles/funkin/notes';
const STRUMS = 'gameplay/notestyles/funkin/note-strumline';
const LANES = ['Left', 'Down', 'Up', 'Right'];
const BPM = 150;
const FPS = 24;

export class NoteFall {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.notes = null;
    this.strums = null;
    this.loading = null;
    this.active = false;
    this.raf = 0;
    this.last = 0;
    this.falling = [];
    this.confirms = [0, 0, 0, 0];
    this.spawnTimer = 0;
    this.still = stillQuery;
  }

  load() {
    this.loading ??= Promise.all([Atlas.load(NOTES), Atlas.load(STRUMS)]).then(([notes, strums]) => {
      this.notes = notes;
      this.strums = strums;
      this.frames = LANES.map((lane) => ({
        note: notes.animation(`note${lane}`)[0],
        idle: strums.animation(`static${lane}`)[0],
        confirm: strums.animation(`confirm${lane}`)
      }));
    });
    return this.loading;
  }

  async start() {
    if (this.active) return;
    this.active = true;
    this.canvas.classList.add('active');
    try {
      await this.load();
    } catch {
      this.stop();
      return;
    }
    if (!this.active) return;
    this.falling = [];
    this.spawnTimer = 0;
    this.last = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame((time) => this.tick(time));
  }

  stop() {
    this.active = false;
    this.canvas.classList.remove('active');
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  layout() {
    const ratio = Math.min(2, devicePixelRatio || 1);
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (this.canvas.width !== Math.round(width * ratio) || this.canvas.height !== Math.round(height * ratio)) {
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(height * ratio);
    }
    const lane = Math.min(width / 6, height / 7, 84);
    return {
      ratio,
      width,
      height,
      lane,
      scale: lane / 160,
      left: (width - lane * 4) / 2 + lane / 2,
      strumY: height - lane * 0.75
    };
  }

  spawn(view) {
    const beat = 60 / BPM;
    const steps = [0.5, 0.5, 1, 0.25, 0.5];
    this.spawnTimer += beat * steps[Math.floor(Math.random() * steps.length)];
    const count = Math.random() < 0.18 ? 2 : 1;
    const lanes = new Set();
    while (lanes.size < count) lanes.add(Math.floor(Math.random() * 4));
    for (const lane of lanes) this.falling.push({ lane, y: -view.lane });
  }

  tick(time) {
    if (!this.active) return;
    const delta = Math.min(0.1, (time - this.last) / 1000);
    this.last = time;
    const view = this.layout();
    const speed = view.height / (this.still.matches ? 4 : 1.6);

    this.spawnTimer -= delta;
    if (this.spawnTimer <= 0) this.spawn(view);

    for (const note of this.falling) note.y += speed * delta;
    this.falling = this.falling.filter((note) => {
      if (note.y < view.strumY) return true;
      this.confirms[note.lane] = this.frames[note.lane].confirm.length / FPS + 0.08;
      return false;
    });
    for (let i = 0; i < 4; i++) this.confirms[i] = Math.max(0, this.confirms[i] - delta);

    this.draw(view);
    this.raf = requestAnimationFrame((next) => this.tick(next));
  }

  drawCentered(atlas, frame, x, y, scale) {
    if (!frame) return;
    atlas.drawFrame(this.ctx, frame, x - (frame.frameWidth * scale) / 2, y - (frame.frameHeight * scale) / 2, scale);
  }

  draw(view) {
    const ctx = this.ctx;
    ctx.setTransform(view.ratio, 0, 0, view.ratio, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);
    for (let i = 0; i < 4; i++) {
      const x = view.left + view.lane * i;
      const frames = this.frames[i];
      const remaining = this.confirms[i];
      if (remaining > 0 && frames.confirm.length > 0) {
        const played = frames.confirm.length / FPS + 0.08 - remaining;
        const index = Math.min(frames.confirm.length - 1, Math.floor(played * FPS));
        this.drawCentered(this.strums, frames.confirm[index], x, view.strumY, view.scale);
      } else {
        this.drawCentered(this.strums, frames.idle, x, view.strumY, view.scale);
      }
    }
    for (const note of this.falling) {
      this.drawCentered(this.notes, this.frames[note.lane].note, view.left + view.lane * note.lane, note.y, view.scale);
    }
  }
}
