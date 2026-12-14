/* =========================================================
   Hero: 3D 360° Circular Rotating Clothing Rack
   - Interactive drag/swipe with inertia + snap-to-item
   - Left/Right arrows + keyboard navigation
   - Click any background garment to rotate it to the front
   - Front garment dock: clickable Title -> product.html,
     live color dots, and Add to cart -> variations popover
   ========================================================= */
(function () {
  var esc = function (s) { return CartUI.esc(s); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mqSheet = window.matchMedia('(max-width: 760px)');

  var N = PRODUCTS.length;
  var STEP = (Math.PI * 2) / N;

  var hero, stage, rail, ringBack, ringFront;
  var dockMain, dockIndex, dockPips, dockTitle, dockTitleText, dockPrice, dockColorName, dockDots, dockAddBtn;
  var qa, qaBackdrop;

  var items = [];
  var activeIdx = 0;
  var qaOpen = false;
  var qaPicker = null;
  var lastTrigger = null;

  // 360° rotation state (radians)
  var rotation = 0;
  var targetRotation = 0;
  var angularVel = 0;
  var isDragging = false;
  var hasMoved = false;
  var dragStartX = 0;
  var dragLastX = 0;
  var dragLastT = 0;
  var dragVel = 0;
  var pointerId = null;

  // Stage geometry (updated on resize)
  var geo = { w: 1000, h: 420, cx: 500, cy: 84, rx: 380, ry: 48, itemW: 200, itemH: 266 };

  function mod(n, m) { return ((n % m) + m) % m; }

  function shortestAngleDiff(from, to) {
    var d = (to - from) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  /* ---------------- Build DOM ---------------- */
  function buildRack() {
    rail.innerHTML = PRODUCTS.map(function (p, i) {
      var col = p.colors[0];
      return '<li class="rack-item" data-index="' + i + '" data-id="' + p.id + '">' +
        '<div class="rack-item-sway">' +
          '<div class="rack-garment" role="button" tabindex="-1" aria-label="' + esc(p.name) + '">' +
            Garment.renderProduct(p, col) +
            (p.badge ? '<span class="hang-tag" aria-hidden="true"><span>' + esc(p.badge) + '</span></span>' : '') +
          '</div>' +
        '</div>' +
      '</li>';
    }).join('');

    items = Array.prototype.map.call(rail.querySelectorAll('.rack-item'), function (li, i) {
      var p = PRODUCTS[i];
      return {
        index: i,
        product: p,
        color: p.colors[0].name,
        li: li,
        swayEl: li.querySelector('.rack-item-sway'),
        garmentEl: li.querySelector('.rack-garment'),
        swayA: 0,
        swayV: 0
      };
    });

    // Progress pips
    dockPips.innerHTML = PRODUCTS.map(function (p, i) {
      return '<button type="button" class="dock-pip" data-index="' + i + '" role="tab" ' +
             'aria-label="Bring ' + esc(p.name) + ' to front" aria-selected="' + (i === 0 ? 'true' : 'false') + '"></button>';
    }).join('');
  }

  /* ---------------- Measure & Draw 3D Oval Rail ---------------- */
  function measureAndDrawRail() {
    var w = stage.clientWidth || 1000;
    var h = stage.clientHeight || 420;
    var sample = items[0] ? items[0].li : null;
    var itemW = sample ? sample.offsetWidth : 200;
    var itemH = itemW * (4 / 3);

    var rx = Math.min(w * (w < 680 ? 0.39 : 0.41), 430);
    var ry = Math.min(h * 0.125, 52);
    var cy = Math.max(ry + 24, h * 0.175);

    geo = { w: w, h: h, cx: w / 2, cy: cy, rx: rx, ry: ry, itemW: itemW, itemH: itemH };

    var xL = geo.cx - rx;
    var xR = geo.cx + rx;
    var rodLx = geo.cx - rx * 0.62;
    var rodRx = geo.cx + rx * 0.62;
    var rodY = geo.cy - ry * Math.sqrt(1 - 0.62 * 0.62);

    // Back half of elliptical rail + ceiling suspension rods
    ringBack.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    ringBack.innerHTML =
      '<defs>' +
        '<linearGradient id="railBackGrad" x1="0" x2="0" y1="0" y2="1">' +
          '<stop offset="0%" stop-color="#c9c9c9"/>' +
          '<stop offset="50%" stop-color="#8b8b8b"/>' +
          '<stop offset="100%" stop-color="#a8a8a8"/>' +
        '</linearGradient>' +
        '<linearGradient id="rodGrad" x1="0" x2="1" y1="0" y2="0">' +
          '<stop offset="0%" stop-color="#767676"/>' +
          '<stop offset="40%" stop-color="#f2f2f2"/>' +
          '<stop offset="75%" stop-color="#9b9b9b"/>' +
          '<stop offset="100%" stop-color="#696969"/>' +
        '</linearGradient>' +
      '</defs>' +
      // Ceiling rods (extend well above stage so they always reach the ceiling)
      '<rect x="' + (rodLx - 3.5).toFixed(1) + '" y="-900" width="7" height="' + (rodY + 902).toFixed(1) + '" fill="url(#rodGrad)"/>' +
      '<rect x="' + (rodRx - 3.5).toFixed(1) + '" y="-900" width="7" height="' + (rodY + 902).toFixed(1) + '" fill="url(#rodGrad)"/>' +
      // Collar brackets
      '<rect x="' + (rodLx - 7).toFixed(1) + '" y="' + (rodY - 6).toFixed(1) + '" width="14" height="12" rx="3" fill="url(#rodGrad)" stroke="rgba(0,0,0,.18)" stroke-width=".8"/>' +
      '<rect x="' + (rodRx - 7).toFixed(1) + '" y="' + (rodY - 6).toFixed(1) + '" width="14" height="12" rx="3" fill="url(#rodGrad)" stroke="rgba(0,0,0,.18)" stroke-width=".8"/>' +
      // Back arc (upper half of ellipse)
      '<path d="M ' + xL.toFixed(1) + ' ' + cy.toFixed(1) + ' A ' + rx.toFixed(1) + ' ' + ry.toFixed(1) + ' 0 0 1 ' + xR.toFixed(1) + ' ' + cy.toFixed(1) + '" ' +
            'fill="none" stroke="url(#railBackGrad)" stroke-width="6.5" stroke-linecap="round" opacity=".82"/>';

    // Front half of elliptical rail (lower half of ellipse, bright brushed steel)
    ringFront.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    ringFront.innerHTML =
      '<defs>' +
        '<linearGradient id="railFrontGrad" x1="0" x2="0" y1="0" y2="1">' +
          '<stop offset="0%" stop-color="#ffffff"/>' +
          '<stop offset="32%" stop-color="#d2d2d2"/>' +
          '<stop offset="62%" stop-color="#848484"/>' +
          '<stop offset="100%" stop-color="#a6a6a6"/>' +
        '</linearGradient>' +
        '<filter id="railShadow" x="-10%" y="-40%" width="120%" height="220%">' +
          '<feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#1e1810" flood-opacity=".16"/>' +
        '</filter>' +
      '</defs>' +
      '<path d="M ' + xL.toFixed(1) + ' ' + cy.toFixed(1) + ' A ' + rx.toFixed(1) + ' ' + ry.toFixed(1) + ' 0 0 0 ' + xR.toFixed(1) + ' ' + cy.toFixed(1) + '" ' +
            'fill="none" stroke="url(#railFrontGrad)" stroke-width="9" stroke-linecap="round" filter="url(#railShadow)"/>' +
      '<path d="M ' + (xL + 2).toFixed(1) + ' ' + (cy - 1.5).toFixed(1) + ' A ' + (rx - 2).toFixed(1) + ' ' + (ry - 1.5).toFixed(1) + ' 0 0 0 ' + (xR - 2).toFixed(1) + ' ' + (cy - 1.5).toFixed(1) + '" ' +
            'fill="none" stroke="rgba(255,255,255,.65)" stroke-width="1.6" stroke-linecap="round"/>';
  }

  /* ---------------- Active Front Dock ---------------- */
  function syncDock(animate) {
    var item = items[activeIdx];
    var p = item.product;
    var col = getColor(p, item.color);
    var href = productUrl(p, col.name);

    var apply = function () {
      dockIndex.textContent = String(activeIdx + 1).padStart(2, '0') + ' / ' + String(N).padStart(2, '0');
      dockTitle.href = href;
      dockTitleText.textContent = p.name;
      dockPrice.textContent = money(p.price);
      dockColorName.textContent = col.name;

      dockDots.innerHTML = p.colors.map(function (c) {
        var on = c.name === col.name;
        return '<button type="button" class="dot' + (on ? ' is-active' : '') + '" data-color="' + esc(c.name) + '" ' +
               'style="--c:' + c.hex + '" aria-label="Preview ' + esc(c.name) + '" title="' + esc(c.name) + '"></button>';
      }).join('');

      dockPips.querySelectorAll('.dock-pip').forEach(function (pip, idx) {
        var on = idx === activeIdx;
        pip.classList.toggle('is-active', on);
        pip.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    };

    if (animate && !reduceMotion) {
      dockMain.classList.add('is-swapping');
      setTimeout(function () {
        apply();
        dockMain.classList.remove('is-swapping');
      }, 90);
    } else {
      apply();
    }
  }

  function setItemColor(item, colorName) {
    var col = getColor(item.product, colorName);
    if (item.color === col.name) return;
    item.color = col.name;
    var badgeHtml = item.product.badge ? '<span class="hang-tag" aria-hidden="true"><span>' + esc(item.product.badge) + '</span></span>' : '';
    item.garmentEl.innerHTML = Garment.renderProduct(item.product, col) + badgeHtml;
    // gentle celebratory swing
    if (!reduceMotion) item.swayV += 0.9;
    if (item.index === activeIdx) syncDock(false);
  }

  /* ---------------- 360° Rotation Helpers ---------------- */
  function rotateToIndex(idx) {
    if (qaOpen) closeQA();
    var targetAngle = idx * STEP;
    targetRotation = rotation + shortestAngleDiff(rotation, targetAngle);
  }

  function stepBy(dir) {
    if (qaOpen) closeQA();
    // snap target to nearest step first, then advance by dir
    var snapped = Math.round(targetRotation / STEP) * STEP;
    targetRotation = snapped + dir * STEP;
  }

  /* ---------------- Animation Loop (60fps 3D projection + sway) ---------------- */
  function tick() {
    var prevRot = rotation;

    if (!isDragging) {
      var diff = targetRotation - rotation;
      if (Math.abs(diff) > 0.0004) {
        rotation += diff * (reduceMotion ? 0.45 : 0.115);
      } else {
        rotation = targetRotation;
      }
    }

    angularVel = rotation - prevRot;

    // Determine which garment is currently closest to front (theta = 0)
    var nearest = mod(Math.round(rotation / STEP), N);
    if (nearest !== activeIdx) {
      activeIdx = nearest;
      syncDock(true);
    }

    // Update every garment's 3D circular position, scale, depth & pendulum sway
    for (var i = 0; i < N; i++) {
      var it = items[i];
      var theta = i * STEP - rotation;
      var sin = Math.sin(theta);
      var cos = Math.cos(theta); // +1 front, -1 back
      var t = (cos + 1) * 0.5;   // 0 back -> 1 front

      // Hook coordinates on the 3D oval rail
      var hx = geo.cx + sin * geo.rx;
      var hy = geo.cy + cos * geo.ry;

      // Align garment's hook point (54%, 4%) exactly onto (hx, hy)
      var tx = hx - geo.itemW * 0.54;
      var ty = hy - geo.itemH * 0.04;

      var scale = 0.54 + 0.50 * Math.pow(t, 1.15);
      var zIndex = cos < 0
        ? Math.round(18 + (cos + 1) * 78)   // 18..96 (in front of back rail 12, behind front rail 102)
        : Math.round(108 + cos * 80);       // 108..188 (in front of front rail 102)

      var opacity = 0.48 + 0.52 * Math.pow(t, 0.85);
      var blur = t < 0.78 ? (0.78 - t) * 2.3 : 0;
      var bright = 0.86 + 0.14 * t;

      // Subtle 3D foreshortening as garment turns around the circular rack
      var rotY = -sin * 24;

      var isFront = (i === activeIdx && cos > 0.7);
      it.li.classList.toggle('is-front', isFront);

      it.li.style.zIndex = zIndex;
      it.li.style.opacity = isFront ? '1' : opacity.toFixed(3);
      it.li.style.transform =
        'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0) ' +
        'scale(' + scale.toFixed(3) + ') ' +
        'perspective(900px) rotateY(' + rotY.toFixed(1) + 'deg)';
      // Keep front item 100% filter-free for razor-sharp HD fabric texture
      if (isFront) {
        it.li.style.filter = 'none';
      } else {
        it.li.style.filter = blur > 0.08
          ? 'blur(' + blur.toFixed(2) + 'px) brightness(' + bright.toFixed(2) + ')'
          : 'brightness(' + bright.toFixed(2) + ')';
      }

      // Physical pendulum sway driven by rack rotation speed
      if (!reduceMotion) {
        it.swayV += angularVel * cos * 36;
        it.swayV += -0.018 * it.swayA - 0.055 * it.swayV;
        it.swayA = Math.max(-14, Math.min(14, it.swayA + it.swayV));
        if (Math.abs(it.swayA) < 0.01 && Math.abs(it.swayV) < 0.01) {
          it.swayA = 0; it.swayV = 0;
        }
        it.swayEl.style.transform = 'rotate(' + it.swayA.toFixed(2) + 'deg)';
      }
    }

    requestAnimationFrame(tick);
  }

  /* ---------------- Pointer Drag / Swipe + Click ---------------- */
  function bindStage() {
    stage.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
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
        if (qaOpen) closeQA();
      }
      var sensitivity = 1 / Math.max(210, geo.rx * 1.15);
      var dRot = -dx * sensitivity;
      rotation += dRot;
      targetRotation = rotation;
      dragVel = dRot / dt * 16; // rad per ~frame
      dragLastX = e.clientX;
      dragLastT = now;
    });

    function endDrag(e) {
      if (!isDragging || (e.pointerId !== undefined && e.pointerId !== pointerId)) return;
      isDragging = false;
      stage.classList.remove('is-dragging');
      try { stage.releasePointerCapture(pointerId); } catch (err) {}

      if (hasMoved) {
        // Apply momentum and snap cleanly to nearest garment
        var projected = rotation + dragVel * 7;
        targetRotation = Math.round(projected / STEP) * STEP;
      } else {
        // Treat as a click on a garment
        var el = document.elementFromPoint(e.clientX, e.clientY);
        var li = el && el.closest ? el.closest('.rack-item') : null;
        if (li) {
          var idx = parseInt(li.dataset.index, 10);
          if (idx === activeIdx) {
            // Front garment clicked -> go to product page
            var item = items[idx];
            window.location.href = productUrl(item.product, item.color);
          } else {
            // Background garment clicked -> rotate it smoothly to the front
            rotateToIndex(idx);
          }
        }
      }
    }

    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    // Arrows & keyboard
    document.getElementById('rackPrev').addEventListener('click', function () { stepBy(-1); });
    document.getElementById('rackNext').addEventListener('click', function () { stepBy(1); });

    document.addEventListener('keydown', function (e) {
      if (qaOpen || document.getElementById('cartDrawer').classList.contains('is-open')) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepBy(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); stepBy(1); }
    });

    // Progress pips click
    dockPips.addEventListener('click', function (e) {
      var pip = e.target.closest('.dock-pip');
      if (pip) rotateToIndex(parseInt(pip.dataset.index, 10));
    });

    // Color preview dots in dock
    dockDots.addEventListener('click', function (e) {
      var dot = e.target.closest('.dot');
      if (!dot) return;
      var item = items[activeIdx];
      setItemColor(item, dot.dataset.color);
      if (qaOpen && qaPicker) qaPicker.setColor(dot.dataset.color, true);
    });

    // Add to cart button in dock -> open variations popover
    dockAddBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (qaOpen) closeQA();
      else openQA(items[activeIdx], dockAddBtn);
    });

    // Spin rack button -> smooth 1-step or quarter-turn spin demo
    var spinBtn = document.getElementById('spinDemoBtn');
    if (spinBtn) {
      spinBtn.addEventListener('click', function () {
        if (qaOpen) closeQA();
        var snapped = Math.round(targetRotation / STEP) * STEP;
        targetRotation = snapped + STEP * 2;
      });
    }
  }

  /* ---------------- Collection Grid (Shop Drop 04) ---------------- */
  var activeFilter = 'all';

  function renderCollection() {
    var grid = document.getElementById('collectionGrid');
    if (!grid) return;
    var list = activeFilter === 'all'
      ? PRODUCTS
      : PRODUCTS.filter(function (p) { return p.category === activeFilter; });

    grid.innerHTML = list.map(function (p) {
      var rackItem = items.find(function (it) { return it.product.id === p.id; });
      var colName = rackItem ? rackItem.color : p.colors[0].name;
      var col = getColor(p, colName);
      var href = productUrl(p, col.name);
      return '<li class="col-card" data-id="' + p.id + '">' +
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
          p.colors.map(function (c) {
            return '<button type="button" class="dot' + (c.name === col.name ? ' is-active' : '') + '" ' +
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
        var rackItem = items.find(function (it) { return it.product.id === card.dataset.id; });
        if (rackItem) {
          setItemColor(rackItem, dot.dataset.cardColor);
          var col = getColor(rackItem.product, rackItem.color);
          var href = productUrl(rackItem.product, col.name);
          card.querySelector('.col-link-img').innerHTML = Garment.renderProduct(rackItem.product, col, { plain: true });
          card.querySelector('.col-link-img').href = href;
          card.querySelector('.col-name').href = href;
          card.querySelectorAll('.dot').forEach(function (d) {
            d.classList.toggle('is-active', d.dataset.cardColor === col.name);
          });
        }
        return;
      }

      var qBtn = e.target.closest('[data-quick-id]');
      if (qBtn) {
        e.stopPropagation();
        var item = items.find(function (it) { return it.product.id === qBtn.dataset.quickId; });
        if (item) openQA(item, qBtn, true);
      }
    });
  }

  /* ---------------- Quick-Add Variations Popover ---------------- */
  function openQA(item, trigger, forceSheet) {
    qaOpen = true;
    lastTrigger = trigger;
    var p = item.product;

    qaPicker = Picker.create(p, {
      color: item.color,
      compact: true,
      onColorChange: function (col) {
        setItemColor(item, col.name);
        qa.querySelector('.qa-thumb').innerHTML = Garment.renderProduct(p, col, { plain: true });
        qa.querySelector('.qa-title').href = productUrl(p, col.name);
        qa.querySelector('.qa-view').href = productUrl(p, col.name);
      },
      onAdd: function (r) {
        if (!reduceMotion) item.swayV += 1.6;
        CartUI.toast(
          '<span class="toast-dot" style="background:' + r.color.hex + '"></span>' +
          '<span><strong>' + esc(r.product.name) + '</strong> added<br><small>' + esc(r.color.name) + ' / ' + esc(r.size) +
          (r.qty > 1 ? ' × ' + r.qty : '') + '</small></span>' +
          '<button type="button" class="toast-link" data-open-cart>View cart</button>'
        );
        setTimeout(function () { if (qaOpen) closeQA(); }, 650);
      }
    });

    var col = getColor(p, item.color);
    qa.querySelector('.qa-body').innerHTML =
      '<div class="qa-head">' +
        '<div class="qa-thumb">' + Garment.renderProduct(p, col, { plain: true }) + '</div>' +
        '<div class="qa-head-text">' +
          '<a class="qa-title" id="qaTitle" href="' + productUrl(p, col.name) + '">' + esc(p.name) + '</a>' +
          '<div class="qa-price">' + money(p.price) + '</div>' +
        '</div>' +
      '</div>';
    qa.querySelector('.qa-body').appendChild(qaPicker.el);

    var view = document.createElement('a');
    view.className = 'qa-view';
    view.href = productUrl(p, col.name);
    view.innerHTML = 'View full product page <span aria-hidden="true">→</span>';
    qa.querySelector('.qa-body').appendChild(view);

    if (trigger === dockAddBtn) dockAddBtn.setAttribute('aria-expanded', 'true');
    qa.hidden = false;
    var sheet = Boolean(forceSheet) || mqSheet.matches;
    qa.classList.toggle('is-sheet', sheet);
    qaBackdrop.hidden = !sheet;
    if (sheet) document.documentElement.classList.add('no-scroll');
    positionQA();
    requestAnimationFrame(function () {
      qa.classList.add('is-open');
      qaBackdrop.classList.add('is-open');
    });
    setTimeout(function () { qaPicker.focusFirst(); }, 60);
  }

  function closeQA(instant) {
    if (!qaOpen) return;
    qaOpen = false;
    qaPicker = null;
    dockAddBtn.setAttribute('aria-expanded', 'false');
    var wasInside = qa.contains(document.activeElement);
    qa.classList.remove('is-open');
    qaBackdrop.classList.remove('is-open');
    document.documentElement.classList.remove('no-scroll');
    var done = function () { if (!qaOpen) { qa.hidden = true; qaBackdrop.hidden = true; } };
    if (instant) done(); else setTimeout(done, 220);
    if (wasInside && lastTrigger) lastTrigger.focus();
  }

  function positionQA() {
    if (!qaOpen) return;
    if (qa.classList.contains('is-sheet')) {
      qa.style.left = qa.style.top = '';
      return;
    }
    var h = hero.getBoundingClientRect();
    var b = dockAddBtn.getBoundingClientRect();
    var w = qa.offsetWidth, ph = qa.offsetHeight;
    var center = b.left + b.width / 2 - h.left;
    var left = Math.max(12, Math.min(h.width - w - 12, center - w / 2));
    var top = b.top - h.top - ph - 14;
    var below = top < 20;
    if (below) top = b.bottom - h.top + 14;
    qa.style.left = left + 'px';
    qa.style.top = top + 'px';
    qa.style.setProperty('--arrow-x', Math.max(24, Math.min(w - 24, center - left)) + 'px');
    qa.classList.toggle('is-below', below);
  }

  function bindQuickAdd() {
    qa.querySelector('.qa-close').addEventListener('click', function () { closeQA(); });
    qaBackdrop.addEventListener('click', function () { closeQA(); });
    document.addEventListener('pointerdown', function (e) {
      if (!qaOpen) return;
      if (qa.contains(e.target) || e.target.closest('#dockAddBtn') || e.target.closest('.dot') || e.target.closest('.toast')) return;
      closeQA();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && qaOpen) closeQA();
    });
    window.addEventListener('resize', function () {
      measureAndDrawRail();
      if (!qaOpen) return;
      var sheet = mqSheet.matches;
      qa.classList.toggle('is-sheet', sheet);
      qaBackdrop.hidden = !sheet;
      positionQA();
    });
  }

  /* ---------------- Init ---------------- */
  function init() {
    hero = document.querySelector('.hero');
    stage = document.getElementById('rackStage');
    rail = document.getElementById('rail');
    ringBack = document.getElementById('ringBack');
    ringFront = document.getElementById('ringFront');

    dockMain = document.querySelector('.dock-main');
    dockIndex = document.getElementById('dockIndex');
    dockPips = document.getElementById('dockPips');
    dockTitle = document.getElementById('dockTitle');
    dockTitleText = dockTitle.querySelector('.dock-title-text');
    dockPrice = document.getElementById('dockPrice');
    dockColorName = document.getElementById('dockColorName');
    dockDots = document.getElementById('dockDots');
    dockAddBtn = document.getElementById('dockAddBtn');

    qa = document.getElementById('quickAdd');
    qaBackdrop = document.getElementById('qaBackdrop');

    buildRack();
    measureAndDrawRail();
    syncDock(false);
    renderCollection();
    bindStage();
    bindCollection();
    bindQuickAdd();

    // Give each garment a subtle physical sway on load while keeping item 0 centered
    if (!reduceMotion) {
      items.forEach(function (it, idx) {
        it.swayV = (idx % 2 === 0 ? 1 : -1) * 0.45;
      });
    }

    requestAnimationFrame(function () {
      hero.classList.add('is-ready');
      tick();
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    CartUI.init();
    init();
  });
})();
