// کنترلر دوربین مداری با گردی نرم، اینرسی، زوم چرخ/دو انگشتی و هدف متحرک

import * as THREE from 'three';
import { clamp } from '../utils/math.js';

export class SmoothOrbit {
  constructor(camera, dom, opts = {}) {
    this.camera = camera;
    this.dom = dom;
    this.enabled = opts.enabled !== false;
    this.rotateSpeed = opts.rotateSpeed ?? 0.0055;
    this.damping = opts.damping ?? 8;
    this.minPhi = opts.minPhi ?? 0.18;
    this.maxPhi = opts.maxPhi ?? 1.35;
    this.minRadius = opts.minRadius ?? 9;
    this.maxRadius = opts.maxRadius ?? 36;
    this.zoomSpeed = opts.zoomSpeed ?? 1;
    this.theta = opts.theta ?? 0;
    this.phi = opts.phi ?? 0.85;
    this.radius = opts.radius ?? 20;
    this.target = new THREE.Vector3(...(opts.target || [0, 0, 0]));
    this.desired = {
      theta: this.theta,
      phi: this.phi,
      radius: this.radius,
      target: this.target.clone(),
    };
    this.onChange = opts.onChange || null;
    this.onInteract = opts.onInteract || null;

    this._pointers = new Map();
    this._pinch = null;
    this._dragging = false;
    this._last = { x: 0, y: 0 };
    this._start = { x: 0, y: 0 };
    this.dragged = false;

    this._onDown = this._onDown.bind(this);
    this._onMove = this._onMove.bind(this);
    this._onUp = this._onUp.bind(this);
    this._onWheel = this._onWheel.bind(this);

    dom.addEventListener('pointerdown', this._onDown);
    this._win = window;
    this._win.addEventListener('pointermove', this._onMove, { passive: true });
    this._win.addEventListener('pointerup', this._onUp);
    this._win.addEventListener('pointercancel', this._onUp);
    dom.addEventListener('wheel', this._onWheel, { passive: false });

    this._apply();
  }

  _onDown(e) {
    if (!this.enabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this._pointers.size === 1) {
      this._dragging = true;
      this._last.x = this._start.x = e.clientX;
      this._last.y = this._start.y = e.clientY;
      this.dragged = false;
    } else if (this._pointers.size === 2) {
      this._dragging = false;
      const pts = [...this._pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      this._pinch = { dist: Math.max(1, dist), radius: this.desired.radius };
      this.dragged = true;
    }
    if (this.onInteract) this.onInteract('down');
  }

  _onMove(e) {
    if (!this._pointers.has(e.pointerId)) return;
    this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this._pinch && this._pointers.size >= 2) {
      const pts = [...this._pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      this.desired.radius = clamp(
        this._pinch.radius * (this._pinch.dist / Math.max(1, dist)),
        this.minRadius,
        this.maxRadius
      );
      if (this.onInteract) this.onInteract('zoom');
      return;
    }
    if (!this._dragging || !this.enabled) return;
    const dx = e.clientX - this._last.x;
    const dy = e.clientY - this._last.y;
    this._last.x = e.clientX;
    this._last.y = e.clientY;
    if (Math.abs(e.clientX - this._start.x) + Math.abs(e.clientY - this._start.y) > 6) {
      this.dragged = true;
    }
    this.desired.theta -= dx * this.rotateSpeed;
    this.desired.phi = clamp(this.desired.phi - dy * this.rotateSpeed, this.minPhi, this.maxPhi);
    if (this.onInteract) this.onInteract('move');
  }

  _onUp(e) {
    if (!this._pointers.has(e.pointerId)) return;
    this._pointers.delete(e.pointerId);
    if (this._pointers.size === 0) {
      this._dragging = false;
      this._pinch = null;
      if (this.onInteract) this.onInteract('up');
    } else if (this._pointers.size === 1) {
      this._pinch = null;
      const p = [...this._pointers.values()][0];
      this._dragging = true;
      this._last.x = p.x;
      this._last.y = p.y;
    }
  }

  _onWheel(e) {
    if (!this.enabled) return;
    e.preventDefault();
    const factor = Math.exp(clamp(e.deltaY, -120, 120) * 0.0013 * this.zoomSpeed);
    this.desired.radius = clamp(this.desired.radius * factor, this.minRadius, this.maxRadius);
    if (this.onInteract) this.onInteract('zoom');
  }

  /** تنظیم مقادیر هدف (با گردی نرم) */
  set(opts = {}) {
    if (opts.theta !== undefined) this.desired.theta = opts.theta;
    if (opts.phi !== undefined) this.desired.phi = clamp(opts.phi, this.minPhi, this.maxPhi);
    if (opts.radius !== undefined) this.desired.radius = clamp(opts.radius, this.minRadius, this.maxRadius);
    if (opts.target) this.desired.target.set(...opts.target);
    if (opts.immediate) {
      this.theta = this.desired.theta;
      this.phi = this.desired.phi;
      this.radius = this.desired.radius;
      this.target.copy(this.desired.target);
      this._apply();
      if (this.onChange) this.onChange();
    }
  }

  setTarget(vec, immediate = false) {
    this.desired.target.copy(vec);
    if (immediate) {
      this.target.copy(vec);
      this._apply();
    }
  }

  getView() {
    return { theta: this.theta, phi: this.phi, radius: this.radius, target: this.target };
  }

  update(dt) {
    const k = 1 - Math.exp(-this.damping * Math.min(0.1, dt));
    const dTheta = this.desired.theta - this.theta;
    const dPhi = this.desired.phi - this.phi;
    const dRadius = this.desired.radius - this.radius;
    const dTarget = this.desired.target.distanceToSquared(this.target);
    this.theta += dTheta * k;
    this.phi += dPhi * k;
    this.radius += dRadius * k;
    this.target.lerp(this.desired.target, k);
    const moved =
      Math.abs(dTheta) > 1e-5 ||
      Math.abs(dPhi) > 1e-5 ||
      Math.abs(dRadius) > 1e-4 ||
      dTarget > 1e-8;
    this._apply();
    if (moved && this.onChange) this.onChange();
    return moved;
  }

  _apply() {
    const r = this.radius;
    const sp = Math.sin(this.phi);
    const cp = Math.cos(this.phi);
    this.camera.position.set(
      this.target.x + r * sp * Math.sin(this.theta),
      this.target.y + r * cp,
      this.target.z + r * sp * Math.cos(this.theta)
    );
    this.camera.lookAt(this.target);
  }

  dispose() {
    this.dom.removeEventListener('pointerdown', this._onDown);
    this._win.removeEventListener('pointermove', this._onMove);
    this._win.removeEventListener('pointerup', this._onUp);
    this._win.removeEventListener('pointercancel', this._onUp);
    this.dom.removeEventListener('wheel', this._onWheel);
  }
}
