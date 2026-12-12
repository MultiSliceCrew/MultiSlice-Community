import { asset } from './config.js';

const cache = new Map();

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${url}`));
    image.src = url;
  });
}

function parseFrames(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const frames = [];
  for (const node of doc.getElementsByTagName('SubTexture')) {
    const num = (name) => Number(node.getAttribute(name) ?? 0);
    const width = num('width');
    const height = num('height');
    frames.push({
      name: node.getAttribute('name') ?? '',
      x: num('x'),
      y: num('y'),
      width,
      height,
      offsetX: -num('frameX'),
      offsetY: -num('frameY'),
      rotated: node.getAttribute('rotated') === 'true',
      frameWidth: node.hasAttribute('frameWidth') ? num('frameWidth') : node.getAttribute('rotated') === 'true' ? height : width,
      frameHeight: node.hasAttribute('frameHeight') ? num('frameHeight') : node.getAttribute('rotated') === 'true' ? width : height
    });
  }
  return frames;
}

export class Atlas {
  constructor(image, frames) {
    this.image = image;
    this.frames = frames;
  }

  static load(path) {
    if (!cache.has(path)) {
      const promise = Promise.all([
        loadImage(asset(`${path}.png`)),
        fetch(asset(`${path}.xml`)).then((response) => {
          if (!response.ok) throw new Error(`Could not load ${path}.xml`);
          return response.text();
        })
      ]).then(([image, xml]) => new Atlas(image, parseFrames(xml)));
      cache.set(path, promise);
    }
    return cache.get(path);
  }

  animation(prefix, indices) {
    const matching = this.frames
      .filter((frame) => frame.name.startsWith(prefix) && /^\d+$/.test(frame.name.slice(prefix.length)))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    return indices ? indices.map((i) => matching[i]).filter(Boolean) : matching;
  }

  drawFrame(ctx, frame, x, y, scale = 1) {
    if (!frame) return;
    if (frame.rotated) {
      ctx.save();
      ctx.translate(x + frame.offsetX * scale, y + (frame.offsetY + frame.width) * scale);
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(this.image, frame.x, frame.y, frame.width, frame.height, 0, 0, frame.width * scale, frame.height * scale);
      ctx.restore();
      return;
    }
    ctx.drawImage(
      this.image,
      frame.x,
      frame.y,
      frame.width,
      frame.height,
      x + frame.offsetX * scale,
      y + frame.offsetY * scale,
      frame.width * scale,
      frame.height * scale
    );
  }
}

export class AnimatedSprite {
  constructor(canvas, atlas, animations, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.atlas = atlas;
    this.animations = animations;
    this.fps = options.fps ?? 24;
    this.current = null;
    this.frameIndex = 0;
    this.elapsed = 0;
    this.looped = false;
    this.finished = true;

    let width = 0;
    let height = 0;
    for (const frames of Object.values(animations)) {
      for (const frame of frames) {
        width = Math.max(width, frame.frameWidth);
        height = Math.max(height, frame.frameHeight);
      }
    }
    canvas.width = width;
    canvas.height = height;
  }

  play(name, { loop = false, force = true } = {}) {
    if (!force && this.current === name && !this.finished) return;
    this.current = name;
    this.frameIndex = 0;
    this.elapsed = 0;
    this.looped = loop;
    this.finished = false;
    this.draw();
  }

  update(delta) {
    const frames = this.animations[this.current];
    if (!frames || this.finished) return;
    this.elapsed += delta;
    const step = 1 / this.fps;
    let changed = false;
    while (this.elapsed >= step) {
      this.elapsed -= step;
      changed = true;
      if (this.frameIndex < frames.length - 1) this.frameIndex++;
      else if (this.looped) this.frameIndex = 0;
      else {
        this.finished = true;
        break;
      }
    }
    if (changed) this.draw();
  }

  draw() {
    const frames = this.animations[this.current];
    if (!frames) return;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.atlas.drawFrame(this.ctx, frames[this.frameIndex], 0, 0);
  }
}
