/* =========================================================
   Hanger swing physics – a damped pendulum per hanger.
   Hover/brush across the rail and the garments sway.
   ========================================================= */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var bodies = [];
  var running = false;

  function loop() {
    var active = false;
    bodies.forEach(function (b) {
      // pendulum: a'' = -k*a - c*a'
      b.v += -b.k * b.a - b.c * b.v;
      b.a += b.v;
      if (Math.abs(b.a) < 0.01 && Math.abs(b.v) < 0.01) { b.a = 0; b.v = 0; }
      else active = true;
      b.el.style.transform = 'rotate(' + b.a.toFixed(3) + 'deg)';
    });
    if (active) requestAnimationFrame(loop); else running = false;
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(loop); } }

  function attach(el, opts) {
    opts = opts || {};
    var b = { el: el, a: 0, v: 0, k: opts.stiffness || 0.012, c: opts.damping || 0.035 };
    bodies.push(b);
    return {
      impulse: function (v) {
        if (reduce) return;
        b.v += Math.max(-1.6, Math.min(1.6, v));
        kick();
      }
    };
  }

  window.Swing = { attach: attach, reduced: reduce };
})();
