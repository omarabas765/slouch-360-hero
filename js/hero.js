/* =========================================================
   Hero: Full-width Curved Arc Clothing Rail Carousel
   - Single curved brushed-steel rail dipping smoothly in center
   - Center garment is largest & HD sharp; side garments curve
     upward & scale down symmetrically along the arc
   - Interactive drag/swipe, arrows, keyboard & click-to-center
   - Hover center garment -> Add to cart button appears ->
     click Add to cart -> inline Size Picker expands -> 1-click add
   ========================================================= */
(function () {
  var esc = function (s) { return CartUI.esc(s); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var N = PRODUCTS.length;
  var stage, rail, arcRailSvg;
  var centerMeta, centerTitle, centerTitleText, centerPrice, centerCount, centerPips;
  var qa, qaBackdrop;

  var items = [];
  var activeIdx = 0;

  // Continuous carousel position (in item units; 0 = item 0 in center)
  var pos = 0;
  var targetPos = 0;
  var vel = 0;
  var isDragging = false;
  var hasMoved = false;
  var dragStartX = 0;
  var dragLastX = 0;
  var dragLastT = 0;
  var dragVel = 0;
  var pointerId = null;

  // Curved rail geometry (updated on resize)
  var geo = { w: 1440, h: 460, yEdge: 28, drop: 58, spacing: 220, itemW: 230, itemH: 306 };

  function mod(n, m) { return ((n % m) + m) % m; }

  // Signed shortest offset on a ring of length N in (-N/2, N/2]
  function wrapOffset(i, centerPos) {
    var d = (i - centerPos) % N;
    if (d > N / 2) d -= N;
    if (d <= -N / 2) d += N;
    return d;
  }

  // Exact y on the curved quadratic Bézier rail at normalized x u in [0, 1]
  function railY(u) {
    var clamped = Math.max(-0.2, Math.min(1.2, u));
    return geo.yEdge + 4 * geo.drop * clamped * (1 - clamped);
  }

  /* ---------------- Build DOM ---------------- */
  function buildRail() {
    rail.innerHTML = PRODUCTS.map(function (p, i) {
      var col = p.colors[0];
      var soldList = (p.soldOut && p.soldOut[col.name]) || [];
      return '<li class="arc-item" data-index="' + i + '" data-id="' + p.id + '">' +
        '<div class="arc-item-sway">' +
          '<div class="arc-garment">' +
            Garment.renderProduct(p, col) +
            (p.badge ? '<span class="hang-tag" aria-hidden="true"><span>' + esc(p.badge) + '</span></span>' : '') +
            '<div class="quick-overlay">' +
              '<button type="button" class="hover-add-btn" data-act="open-sizes">' +
                '<span class="hover-add-plus" aria-hidden="true">+</span> Add to cart' +
              '</button>' +
              '<div class="inline-sizes" role="group" aria-label="Choose size for ' + esc(p.name) + '">' +
                '<div class="inline-sizes-head">' +
                  '<span>Select size</span>' +
                  '<button type="button" class="inline-sizes-close" data-act="close-sizes" aria-label="Close">×</button>' +
                '</div>' +
                '<div class="inline-sizes-row">' +
                  p.sizes.map(function (sz) {
                    var so = soldList.indexOf(sz) !== -1;
                    return '<button type="button" class="inline-size-btn' + (so ? ' is-soldout' : '') + '" ' +
                           'data-act="pick-size" data-size="' + esc(sz) + '"' + (so ? ' disabled' : '') + '>' +
                           esc(sz) + '</button>';
                  }).join('') +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</li>';
    }).join('');

    items = Array.prototype.map.call(rail.querySelectorAll('.arc-item'), function (li, i) {
      var p = PRODUCTS[i];
      return {
        index: i,
        product: p,
        color: p.colors[0].name,
        li: li,
        swayEl: li.querySelector('.arc-item-sway'),
        swayA: 0,
        swayV: 0
      };
    });

    centerPips.innerHTML = PRODUCTS.map(function (p, i) {
      return '<button type="button" class="center-pip" data-index="' + i + '" role="tab" ' +
             'aria-label="Center ' + esc(p.name) + '" aria-selected="' + (i === 0 ? 'true' : 'false') + '"></button>';
    }).join('');
  }

  /* ---------------- Measure & Draw Full-Width Curved Rail ---------------- */
  function measureAndDrawRail() {
    var w = stage.clientWidth || window.innerWidth || 1440;
    var h = stage.clientHeight || 460;
    var sample = items[0] ? items[0].li : null;
    var itemW = sample ? sample.offsetWidth : 220;
    var itemH = itemW * (4 / 3);

    var yEdge = w < 760 ? 20 : 22;
    var drop = w < 760 ? 34 : Math.min(72, Math.max(46, w * 0.048));
    var spacing = w < 760 ? Math.max(155, w * 0.44) : Math.max(185, Math.min(255, w / 6.0));

    geo = { w: w, h: h, yEdge: yEdge, drop: drop, spacing: spacing, itemW: itemW, itemH: itemH };

    // Control point for quadratic Bézier so midpoint (u=0.5) is exactly yEdge + drop
    var ctrlY = yEdge + drop * 2;
    var rodLx = w * 0.20;
    var rodRx = w * 0.80;
    var rodLy = railY(0.20);
    var rodRy = railY(0.80);

    arcRailSvg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    arcRailSvg.innerHTML =
      '<defs>' +
        '<linearGradient id="arcMetal" x1="0" x2="0" y1="0" y2="1">' +
          '<stop offset="0%" stop-color="#ffffff"/>' +
          '<stop offset="32%" stop-color="#d4d4d4"/>' +
          '<stop offset="64%" stop-color="#878787"/>' +
          '<stop offset="100%" stop-color="#a8a8a8"/>' +
        '</linearGradient>' +
        '<linearGradient id="arcRod" x1="0" x2="1" y1="0" y2="0">' +
          '<stop offset="0%" stop-color="#767676"/>' +
          '<stop offset="42%" stop-color="#f5f5f5"/>' +
          '<stop offset="75%" stop-color="#9a9a9a"/>' +
          '<stop offset="100%" stop-color="#696969"/>' +
        '</linearGradient>' +
        '<filter id="arcShadow" x="-5%" y="-40%" width="110%" height="220%">' +
          '<feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#1e1810" flood-opacity=".14"/>' +
        '</filter>' +
      '</defs>' +
      // Two sleek vertical ceiling suspension rods
      '<rect x="' + (rodLx - 3).toFixed(1) + '" y="-900" width="6" height="' + (rodLy + 902).toFixed(1) + '" fill="url(#arcRod)"/>' +
      '<rect x="' + (rodRx - 3).toFixed(1) + '" y="-900" width="6" height="' + (rodRy + 902).toFixed(1) + '" fill="url(#arcRod)"/>' +
      '<rect x="' + (rodLx - 6.5).toFixed(1) + '" y="' + (rodLy - 5).toFixed(1) + '" width="13" height="10" rx="2.5" fill="url(#arcRod)" stroke="rgba(0,0,0,.18)" stroke-width=".7"/>' +
      '<rect x="' + (rodRx - 6.5).toFixed(1) + '" y="' + (rodRy - 5).toFixed(1) + '" width="13" height="10" rx="2.5" fill="url(#arcRod)" stroke="rgba(0,0,0,.18)" stroke-width=".7"/>' +
      // Full-width curved brushed-steel rail
      '<path d="M -8 ' + yEdge.toFixed(1) + ' Q ' + (w / 2).toFixed(1) + ' ' + ctrlY.toFixed(1) + ' ' + (w + 8).toFixed(1) + ' ' + yEdge.toFixed(1) + '" ' +
            'fill="none" stroke="url(#arcMetal)" stroke-width="9" stroke-linecap="round" filter="url(#arcShadow)"/>' +
      '<path d="M -8 ' + (yEdge - 1.6).toFixed(1) + ' Q ' + (w / 2).toFixed(1) + ' ' + (ctrlY - 1.6).toFixed(1) + ' ' + (w + 8).toFixed(1) + ' ' + (yEdge - 1.6).toFixed(1) + '" ' +
            'fill="none" stroke="rgba(255,255,255,.72)" stroke-width="1.5" stroke-linecap="round"/>';
  }

  /* ---------------- Center Product Meta ---------------- */
  function syncCenterMeta(animate) {
    var item = items[activeIdx];
    var p = item.product;
    var href = productUrl(p, item.color);

    var apply = function () {
      centerTitle.href = href;
      centerTitleText.textContent = p.name;
      centerPrice.textContent = money(p.price);
      centerCount.textContent = String(activeIdx + 1).padStart(2, '0') + ' / ' + String(N).padStart(2, '0');
      centerPips.querySelectorAll('.center-pip').forEach(function (pip, idx) {
        var on = idx === activeIdx;
        pip.classList.toggle('is-active', on);
        pip.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    };

    if (animate && !reduceMotion) {
      centerMeta.classList.add('is-swapping');
      setTimeout(function () {
        apply();
        centerMeta.classList.remove('is-swapping');
      }, 85);
    } else {
      apply();
    }
  }

  function closeAllSizePickers() {
    items.forEach(function (it) { it.li.classList.remove('is-selecting'); });
  }

  function goToIndex(idx) {
    closeAllSizePickers();
    var diff = wrapOffset(idx, pos);
    targetPos = pos + diff;
  }

  function stepBy(dir) {
    closeAllSizePickers();
    targetPos = Math.round(targetPos) + dir;
  }

  /* ---------------- Smooth 60fps Curved Rail Animation Loop ---------------- */
  function tick() {
    var prevPos = pos;

    if (!isDragging) {
      var diff = targetPos - pos;
      if (Math.abs(diff) > 0.0005) {
        pos += diff * (reduceMotion ? 0.45 : 0.125);
      } else {
        pos = targetPos;
      }
    }

    vel = pos - prevPos;

    var nearest = mod(Math.round(pos), N);
    if (nearest !== activeIdx) {
      closeAllSizePickers();
      activeIdx = nearest;
      syncCenterMeta(true);
    }

    var cx = geo.w / 2;

    for (var i = 0; i < N; i++) {
      var it = items[i];
      var offset = wrapOffset(i, pos);
      var dist = Math.abs(offset);

      // Slightly compress outer spacing so all 7 curve gracefully across desktop width
      var sign = offset < 0 ? -1 : 1;
      var easedOffset = sign * (dist - 0.045 * dist * dist);
      var hx = cx + easedOffset * geo.spacing;
      var u = hx / geo.w;
      var hy = railY(u);

      // Center garment is largest (1.18), smoothly scaling down outward along the curved rail
      var scale = 0.54 + 0.64 * Math.exp(-dist * dist * 0.36);

      // Align hook tip (54%, 4%) directly onto (hx, hy) on the curved steel bar
      var tx = hx - geo.itemW * 0.54;
      var ty = hy - geo.itemH * 0.04;

      var zIndex = Math.round(100 - dist * 20);
      // Keep garments crisp & visible; only fade softly at extreme wrap edges
      var opacity = dist > 2.85 ? Math.max(0, 1 - (dist - 2.85) / 0.55) : 1;

      var isCenter = (i === activeIdx && dist < 0.35);
      it.li.classList.toggle('is-center', isCenter);
      it.li.style.zIndex = zIndex;
      it.li.style.opacity = opacity.toFixed(3);
      it.li.style.transform =
        'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0) scale(' + scale.toFixed(3) + ')';

      // Subtle physical pendulum sway when sliding along the curved rail
      if (!reduceMotion) {
        it.swayV += vel * 16;
        it.swayV += -0.02 * it.swayA - 0.06 * it.swayV;
        it.swayA = Math.max(-11, Math.min(11, it.swayA + it.swayV));
        if (Math.abs(it.swayA) < 0.01 && Math.abs(it.swayV) < 0.01) {
          it.swayA = 0; it.swayV = 0;
        }
        it.swayEl.style.transform = 'rotate(' + it.swayA.toFixed(2) + 'deg)';
      }
    }

    requestAnimationFrame(tick);
  }

  /* ---------------- Interactions ---------------- */
  function bindStage() {
    // Handle inline hover Add-to-cart & instant size selection clicks
    rail.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      e.stopPropagation();
      var li = btn.closest('.arc-item');
      var item = items[parseInt(li.dataset.index, 10)];
      var act = btn.dataset.act;

      if (act === 'open-sizes') {
        closeAllSizePickers();
        li.classList.add('is-selecting');
      } else if (act === 'close-sizes') {
        li.classList.remove('is-selecting');
      } else if (act === 'pick-size' && !btn.disabled) {
        var size = btn.dataset.size;
        var col = getColor(item.product, item.color);
        Cart.add({ id: item.product.id, color: col.name, size: size, qty: 1 });
        CartUI.fly(btn, col.hex);
        if (!reduceMotion) item.swayV += 1.5;
        btn.classList.add('is-added');
        var prevTxt = btn.textContent;
        btn.textContent = '✓';
        CartUI.toast(
          '<span class="toast-dot" style="background:' + col.hex + '"></span>' +
          '<span><strong>' + esc(item.product.name) + '</strong> added<br><small>' + esc(col.name) + ' / ' + esc(size) + '</small></span>' +
          '<button type="button" class="toast-link" data-open-cart>View cart</button>'
        );
        setTimeout(function () {
          btn.classList.remove('is-added');
          btn.textContent = prevTxt;
          li.classList.remove('is-selecting');
        }, 700);
      }
    });

    // Pointer drag / swipe along the curved rail
    stage.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || e.target.closest('.quick-overlay')) return;
      isDragging = true;
      hasMoved = false;
      pointerId = e.pointerId;
      dragStartX = dragLastX = e.clientX;
      dragLastT = performance.now();
      dragVel = 0;
      stage.classList.add('is-dragging');
      stage.setPointerCapture(pointerId);
    });

    stage.addEventListener('pointermove', function (e) {
      if (!isDragging || e.pointerId !== pointerId) return;
      var now = performance.now();
      var dx = e.clientX - dragLastX;
      var dt = Math.max(8, now - dragLastT);
      if (Math.abs(e.clientX - dragStartX) > 6) {
        hasMoved = true;
        closeAllSizePickers();
      }
      var dPos = -dx / geo.spacing;
      pos += dPos;
      targetPos = pos;
      dragVel = (dPos / dt) * 16;
      dragLastX = e.clientX;
      dragLastT = now;
    });

    function endDrag(e) {
      if (!isDragging || (e.pointerId !== undefined && e.pointerId !== pointerId)) return;
      isDragging = false;
      stage.classList.remove('is-dragging');
      try { stage.releasePointerCapture(pointerId); } catch (err) {}

      if (hasMoved) {
        targetPos = Math.round(pos + dragVel * 5);
      } else {
        var el = document.elementFromPoint(e.clientX, e.clientY);
        var li = el && el.closest ? el.closest('.arc-item') : null;
        if (li) {
          var idx = parseInt(li.dataset.index, 10);
          if (idx === activeIdx) {
            // Clicking center garment navigates to its product page
            var item = items[idx];
            window.location.href = productUrl(item.product, item.color);
          } else {
            // Clicking any side garment smoothly slides it into the center & scales it up!
            goToIndex(idx);
          }
        }
      }
    }

    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    // Close inline size picker if clicking outside
    document.addEventListener('pointerdown', function (e) {
      if (!e.target.closest('.quick-overlay')) closeAllSizePickers();
    });

    // Arrows & keyboard
    document.getElementById('arcPrev').addEventListener('click', function () { stepBy(-1); });
    document.getElementById('arcNext').addEventListener('click', function () { stepBy(1); });

    document.addEventListener('keydown', function (e) {
      if (document.getElementById('cartDrawer').classList.contains('is-open')) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepBy(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); stepBy(1); }
      if (e.key === 'Escape') closeAllSizePickers();
    });

    centerPips.addEventListener('click', function (e) {
      var pip = e.target.closest('.center-pip');
      if (pip) goToIndex(parseInt(pip.dataset.index, 10));
    });

    window.addEventListener('resize', measureAndDrawRail);
  }

  /* ---------------- Collection Grid & Quick-Add Sheet ---------------- */
  var activeFilter = 'all';
  var qaOpen = false;

  function openSheet(product, colorName) {
    qaOpen = true;
    var col = getColor(product, colorName);
    var picker = Picker.create(product, {
      color: col.name,
      compact: true,
      onColorChange: function (c) {
        qa.querySelector('.qa-thumb').innerHTML = Garment.renderProduct(product, c, { plain: true });
        qa.querySelector('.qa-title').href = productUrl(product, c.name);
        qa.querySelector('.qa-view').href = productUrl(product, c.name);
      },
      onAdd: function (r) {
        CartUI.toast(
          '<span class="toast-dot" style="background:' + r.color.hex + '"></span>' +
          '<span><strong>' + esc(r.product.name) + '</strong> added<br><small>' + esc(r.color.name) + ' / ' + esc(r.size) +
          (r.qty > 1 ? ' × ' + r.qty : '') + '</small></span>' +
          '<button type="button" class="toast-link" data-open-cart>View cart</button>'
        );
        setTimeout(function () { if (qaOpen) closeSheet(); }, 650);
      }
    });

    qa.querySelector('.qa-body').innerHTML =
      '<div class="qa-head">' +
        '<div class="qa-thumb">' + Garment.renderProduct(product, col, { plain: true }) + '</div>' +
        '<div class="qa-head-text">' +
          '<a class="qa-title" id="qaTitle" href="' + productUrl(product, col.name) + '">' + esc(product.name) + '</a>' +
          '<div class="qa-price">' + money(product.price) + '</div>' +
        '</div>' +
      '</div>';
    qa.querySelector('.qa-body').appendChild(picker.el);
    var view = document.createElement('a');
    view.className = 'qa-view';
    view.href = productUrl(product, col.name);
    view.innerHTML = 'View full product page <span aria-hidden="true">→</span>';
    qa.querySelector('.qa-body').appendChild(view);

    qa.hidden = false;
    qaBackdrop.hidden = false;
    document.documentElement.classList.add('no-scroll');
    requestAnimationFrame(function () {
      qa.classList.add('is-open');
      qaBackdrop.classList.add('is-open');
    });
  }

  function closeSheet() {
    if (!qaOpen) return;
    qaOpen = false;
    qa.classList.remove('is-open');
    qaBackdrop.classList.remove('is-open');
    document.documentElement.classList.remove('no-scroll');
    setTimeout(function () { if (!qaOpen) { qa.hidden = true; qaBackdrop.hidden = true; } }, 240);
  }

  function renderCollection() {
    var grid = document.getElementById('collectionGrid');
    if (!grid) return;
    var list = activeFilter === 'all'
      ? PRODUCTS
      : PRODUCTS.filter(function (p) { return p.category === activeFilter; });

    grid.innerHTML = list.map(function (p) {
      var col = p.colors[0];
      var href = productUrl(p, col.name);
      return '<li class="col-card" data-id="' + p.id + '" data-color="' + esc(col.name) + '">' +
        '<div class="col-stage">' +
          (p.badge ? '<span class="col-badge">' + esc(p.badge) + '</span>' : '') +
          '<a class="col-link-img" href="' + href + '" aria-label="View ' + esc(p.name) + '">' +
            Garment.renderProduct(p, col, { plain: true }) +
          '</a>' +
          '<button type="button" class="col-quick-btn" data-quick-id="' + p.id + '">+ Quick add</button>' +
        '</div>' +
        '<div class="col-info">' +
          '<a class="col-name" href="' + href + '">' + esc(p.name) + '</a>' +
          '<span class="col-price">' + money(p.price) + '</span>' +
        '</div>' +
        '<div class="col-dots" role="group" aria-label="Preview colors">' +
          p.colors.map(function (c, ci) {
            return '<button type="button" class="dot' + (ci === 0 ? ' is-active' : '') + '" ' +
                   'data-card-color="' + esc(c.name) + '" style="--c:' + c.hex + '" ' +
                   'aria-label="Preview ' + esc(c.name) + '" title="' + esc(c.name) + '"></button>';
          }).join('') +
        '</div>' +
      '</li>';
    }).join('');
  }

  function setFilter(cat) {
    activeFilter = cat;
    document.querySelectorAll('.filter-pill').forEach(function (btn) {
      var on = btn.dataset.filter === cat;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    renderCollection();
  }

  function bindCollection() {
    var grid = document.getElementById('collectionGrid');
    if (!grid) return;

    document.querySelectorAll('.filter-pill').forEach(function (btn) {
      btn.addEventListener('click', function () { setFilter(btn.dataset.filter); });
    });
    document.querySelectorAll('[data-filter-link]').forEach(function (a) {
      a.addEventListener('click', function () { setFilter(a.dataset.filterLink); });
    });

    grid.addEventListener('click', function (e) {
      var dot = e.target.closest('[data-card-color]');
      if (dot) {
        var card = dot.closest('.col-card');
        var p = getProduct(card.dataset.id);
        var col = getColor(p, dot.dataset.cardColor);
        card.dataset.color = col.name;
        var href = productUrl(p, col.name);
        card.querySelector('.col-link-img').innerHTML = Garment.renderProduct(p, col, { plain: true });
        card.querySelector('.col-link-img').href = href;
        card.querySelector('.col-name').href = href;
        card.querySelectorAll('.dot').forEach(function (d) {
          d.classList.toggle('is-active', d.dataset.cardColor === col.name);
        });
        return;
      }
      var qBtn = e.target.closest('[data-quick-id]');
      if (qBtn) {
        var cardEl = qBtn.closest('.col-card');
        openSheet(getProduct(qBtn.dataset.quickId), cardEl.dataset.color);
      }
    });

    qa.querySelector('.qa-close').addEventListener('click', closeSheet);
    qaBackdrop.addEventListener('click', closeSheet);
  }

  function init() {
    stage = document.getElementById('arcStage');
    rail = document.getElementById('rail');
    arcRailSvg = document.getElementById('arcRailSvg');
    centerMeta = document.getElementById('centerMeta');
    centerTitle = document.getElementById('centerTitle');
    centerTitleText = centerTitle.querySelector('.center-title-text');
    centerPrice = document.getElementById('centerPrice');
    centerCount = document.getElementById('centerCount');
    centerPips = document.getElementById('centerPips');
    qa = document.getElementById('quickAdd');
    qaBackdrop = document.getElementById('qaBackdrop');

    buildRail();
    measureAndDrawRail();
    syncCenterMeta(false);
    renderCollection();
    bindStage();
    bindCollection();

    if (!reduceMotion) {
      items.forEach(function (it, idx) {
        it.swayV = (idx % 2 === 0 ? 1 : -1) * 0.4;
      });
    }

    requestAnimationFrame(tick);
  }

  document.addEventListener('DOMContentLoaded', function () {
    CartUI.init();
    init();
  });
})();
