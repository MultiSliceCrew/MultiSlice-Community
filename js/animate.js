import { asset } from './config.js';

const IDENTITY = [1, 0, 0, 1, 0, 0];
const cache = new Map();

function multiply(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
  ];
}

function combineColor(parent, color) {
  if (!color) return parent;
  let alpha = 1;
  let shade = 1;
  switch (color.M) {
    case 'CA':
      alpha = color.AM ?? 1;
      break;
    case 'AD':
      alpha = (color.AM ?? 1) + (color.AO ?? 0) / 255;
      shade = ((color.RM ?? 1) + (color.GM ?? 1) + (color.BM ?? 1)) / 3 + ((color.RO ?? 0) + (color.GO ?? 0) + (color.BO ?? 0)) / 765;
      break;
    case 'CBRT':
      shade = 1 + (color.BRT ?? 0);
      break;
    default:
      return parent;
  }
  return { alpha: parent.alpha * Math.max(0, Math.min(1, alpha)), shade: parent.shade * Math.max(0, shade) };
}

async function readJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  const text = await response.text();
  return JSON.parse(text.replace(/^﻿/, ''));
}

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

function timelineLength(layers) {
  let length = 0;
  for (const layer of layers) {
    const frames = layer.FR ?? [];
    const last = frames[frames.length - 1];
    if (last) length = Math.max(length, last.I + last.DU);
  }
  return length;
}

function keyframeAt(layer, frame) {
  const frames = layer.FR ?? [];
  let low = 0;
  let high = frames.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const keyframe = frames[middle];
    if (frame < keyframe.I) high = middle - 1;
    else if (frame >= keyframe.I + keyframe.DU) low = middle + 1;
    else return keyframe;
  }
  return null;
}

export class AnimateAtlas {
  constructor(animation, spritemap, image) {
    this.image = image;
    this.frameRate = animation.MD?.FRT ?? 24;
    this.sprites = new Map(spritemap.ATLAS.SPRITES.map(({ SPRITE }) => [SPRITE.name, SPRITE]));
    this.symbols = new Map();
    for (const symbol of animation.SD?.S ?? []) {
      this.symbols.set(symbol.SN, { layers: symbol.TL.L, length: timelineLength(symbol.TL.L) });
    }
    this.root = { layers: animation.AN.TL.L, length: timelineLength(animation.AN.TL.L) };
    this.rootMatrix = animation.AN.STI?.SI?.MX ?? IDENTITY;
    this.labels = new Map();
    for (const layer of this.root.layers) {
      for (const keyframe of layer.FR ?? []) {
        if (keyframe.N && !this.labels.has(keyframe.N)) this.labels.set(keyframe.N, { start: keyframe.I, length: keyframe.DU });
      }
    }
    this.canFilter = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
  }

  static load(path) {
    if (!cache.has(path)) {
      const promise = Promise.all([readJson(asset(`${path}/Animation.json`)), readJson(asset(`${path}/spritemap1.json`)), loadImage(asset(`${path}/spritemap1.png`))]).then(
        ([animation, spritemap, image]) => new AnimateAtlas(animation, spritemap, image)
      );
      promise.catch(() => cache.delete(path));
      cache.set(path, promise);
    }
    return cache.get(path);
  }

  walk(timeline, frame, matrix, color, visit) {
    for (let i = timeline.layers.length - 1; i >= 0; i--) {
      const keyframe = keyframeAt(timeline.layers[i], frame);
      if (!keyframe) continue;
      for (const element of keyframe.E ?? []) {
        if (element.ASI) {
          visit(element.ASI.N, multiply(matrix, element.ASI.MX ?? IDENTITY), color);
          continue;
        }
        const instance = element.SI;
        if (!instance) continue;
        const symbol = this.symbols.get(instance.SN);
        if (!symbol || symbol.length === 0) continue;
        const local = frame - keyframe.I;
        const first = instance.FF ?? 0;
        let child;
        if (instance.LP === 'SF') child = first;
        else if (instance.LP === 'PO') child = Math.min(first + local, symbol.length - 1);
        else child = (first + local) % symbol.length;
        this.walk(symbol, child, multiply(matrix, instance.MX ?? IDENTITY), combineColor(color, instance.C), visit);
      }
    }
  }

  draw(ctx, frame, matrix = IDENTITY) {
    const base = multiply(matrix, this.rootMatrix);
    this.walk(this.root, frame, base, { alpha: 1, shade: 1 }, (name, m, color) => {
      const sprite = this.sprites.get(name);
      if (!sprite || color.alpha <= 0) return;
      ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
      ctx.globalAlpha = color.alpha;
      const shaded = this.canFilter && Math.abs(color.shade - 1) > 0.01;
      if (shaded) ctx.filter = `brightness(${color.shade})`;
      if (sprite.rotated) {
        ctx.transform(0, -1, 1, 0, 0, sprite.w);
        ctx.drawImage(this.image, sprite.x, sprite.y, sprite.h, sprite.w, 0, 0, sprite.h, sprite.w);
      } else {
        ctx.drawImage(this.image, sprite.x, sprite.y, sprite.w, sprite.h, 0, 0, sprite.w, sprite.h);
      }
      if (shaded) ctx.filter = 'none';
    });
    ctx.globalAlpha = 1;
  }

  bounds(labels) {
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const name of labels) {
      const label = this.labels.get(name);
      if (!label) continue;
      for (let frame = label.start; frame < label.start + label.length; frame++) {
        this.walk(this.root, frame, this.rootMatrix, { alpha: 1, shade: 1 }, (sprite, m) => {
          const data = this.sprites.get(sprite);
          if (!data) return;
          const width = data.rotated ? data.h : data.w;
          const height = data.rotated ? data.w : data.h;
          for (const [x, y] of [[0, 0], [width, 0], [0, height], [width, height]]) {
            const px = m[0] * x + m[2] * y + m[4];
            const py = m[1] * x + m[3] * y + m[5];
            left = Math.min(left, px);
            top = Math.min(top, py);
            right = Math.max(right, px);
            bottom = Math.max(bottom, py);
          }
        });
      }
    }
    if (!Number.isFinite(left)) return { x: 0, y: 0, width: 1, height: 1 };
    return { x: left, y: top, width: right - left, height: bottom - top };
  }
}

export class AnimatePlayer {
  constructor(canvas, atlas, { fit = ['Idle'], pad = 8, maxBottom = Infinity } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.atlas = atlas;
    this.box = atlas.bounds(fit);
    if (this.box.y + this.box.height > maxBottom) this.box.height = Math.max(1, maxBottom - this.box.y);
    this.pad = pad;
    this.label = null;
    this.frame = 0;
    this.elapsed = 0;
    this.loop = false;
    this.onEnd = null;
    this.resize();
  }

  resize() {
    const ratio = Math.min(2, devicePixelRatio || 1);
    const height = this.canvas.clientHeight || this.box.height;
    const scale = (height / (this.box.height + this.pad * 2)) * ratio;
    this.scale = Math.min(scale, ratio);
    this.canvas.width = Math.max(1, Math.round((this.box.width + this.pad * 2) * this.scale));
    this.canvas.height = Math.max(1, Math.round((this.box.height + this.pad * 2) * this.scale));
    this.render();
  }

  play(label, { loop = false, onEnd = null } = {}) {
    if (!this.atlas.labels.has(label)) {
      onEnd?.();
      return;
    }
    this.label = label;
    this.frame = 0;
    this.elapsed = 0;
    this.loop = loop;
    this.onEnd = onEnd;
    this.render();
  }

  update(delta) {
    const label = this.atlas.labels.get(this.label);
    if (!label) return;
    this.elapsed += delta;
    const step = 1 / this.atlas.frameRate;
    let changed = false;
    while (this.elapsed >= step) {
      this.elapsed -= step;
      changed = true;
      if (this.frame < label.length - 1) this.frame++;
      else if (this.loop) this.frame = 0;
      else {
        const done = this.onEnd;
        this.onEnd = null;
        done?.();
        break;
      }
    }
    if (changed) this.render();
  }

  render() {
    const label = this.atlas.labels.get(this.label);
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!label) return;
    const s = this.scale;
    this.atlas.draw(ctx, label.start + this.frame, [s, 0, 0, s, (this.pad - this.box.x) * s, (this.pad - this.box.y) * s]);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}
