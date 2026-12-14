/* =========================================================
   Hero: Curved Rail Descending Directly From Header
   - Rail starts flush at the header bottom and curves down into center
   - Smooth, rock-steady gliding (zero wobble/sway when browsing)
   - Center item scales up; hover shows Add to cart -> instant sizes
   - Clicking center garment or its title opens an inline Mini Single
     Product view inside the same slider with a Back button
   ========================================================= */
(function () {
  var esc = function (s) { return CartUI.esc(s); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mqMobile = window.matchMedia('(max-width: 860px)');

  var N = PRODUCTS.length;
  var hero, stage, rail, arcRailSvg;
  var centerMeta, centerTitle, centerTitleText, centerPrice, centerCount, centerPips;
  var miniSingle, miniGallery, miniBody, miniBack, miniFullLink;
  var qa, qaBackdrop;

  var items = [];
  var activeIdx = 0;

  // Detail (Mini Single) mode state: 0 = rail carousel, 1 = inline mini single open
  var detailMode = false;
  var detailProgress = 0;

  // Continuous carousel position (in item units; 0 = item 0 in center)
  var pos = 0;
  var targetPos = 0;
  var isDragging = false;
  var hasMoved = false;
  var dragStartX = 0;
  var dragLastX = 0;
  var dragLastT = 0;
  var dragVel = 0;
  var pointerId = null;

  // Curved rail geometry anchored flush to the header (y = 0 at left & right header mounts)
  var geo = { w: 1440, h: 500, xStart: 90, xEnd: 1350, drop: 112, spacing: 205, itemW: 230, itemH: 306 };

  function mod(n, m) { return ((n % m) + m) % m; }

  function wrapOffset(i, centerPos) {
    var d = (i - centerPos) % N;
    if (d > N / 2) d -= N;
    if (d <= -N / 2) d += N;
    return d;
  }

  // Exact y on the header-anchored quadratic Bézier arc from (xStart, 0) to (xEnd, 0) with midpoint y = drop
  function railY(x) {
    var span = geo.xEnd - geo.xStart;
    var t = Math.max(0, Math.min(1, (x - geo.xStart) / span));
    return 4 * geo.drop * t * (1 - t);
  }

  /* ---------------- Build DOM ---------------- */
  function buildRail() {
    rail.innerHTML = PRODUCTS.map(function (p, i) {
      var col = p.colors[0];
      var soldList = (p.soldOut && p.soldOut[col.name]) || [];
      return '<li class="arc-item" data-index="' + i + '" data-id="' + p.id + '">' +
        '<div class="arc-garment">' +
          '<div class="arc-garment-media">' + Garment.renderProduct(p, col) + '</div>' +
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
      '</li>';
    }).join('');

    items = Array.prototype.map.call(rail.querySelectorAll('.arc-item'), function (li, i) {
      var p = PRODUCTS[i];
      return {
        index: i,
        product: p,
        color: p.colors[0].name,
        li: li,
        mediaEl: li.querySelector('.arc-garment-media')
      };
    });

    centerPips.innerHTML = PRODUCTS.map(function (p, i) {
      return '<button type="button" class="center-pip" data-index="' + i + '" role="tab" ' +
             'aria-label="Center ' + esc(p.name) + '" aria-selected="' + (i === 0 ? 'true' : 'false') + '"></button>';
    }).join('');
  }

  /* ---------------- Measure & Draw Header-Anchored Curved Rail ---------------- */
  function measureAndDrawRail() {
    var w = stage.clientWidth || window.innerWidth || 1440;
    var h = stage.clientHeight || 500;
    var sample = items[0] ? items[0].li : null;
    var itemW = sample ? sample.offsetWidth : 220;
    var itemH = itemW * (4 / 3);

    // Rail starts directly from the header bottom with clean safe margins clear of .hero-top labels
    var inset = w < 820 ? 18 : Math.max(175, w * 0.13);
    var xStart = inset;
    var xEnd = w - inset;
    var drop = w < 820 ? 64 : Math.min(110, Math.max(78, h * 0.20));
    var spacing = w < 820 ? Math.max(150, w * 0.42) : Math.max(170, Math.min(228, (xEnd - xStart) / 5.8));

    geo = { w: w, h: h, xStart: xStart, xEnd: xEnd, drop: drop, spacing: spacing, itemW: itemW, itemH: itemH };

    var ctrlY = drop * 2;
    arcRailSvg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    arcRailSvg.innerHTML =
      '<defs>' +
        '<linearGradient id="arcMetal" x1="0" x2="0" y1="0" y2="1">' +
          '<stop offset="0%" stop-color="#ffffff"/>' +
          '<stop offset="32%" stop-color="#d4d4d4"/>' +
          '<stop offset="64%" stop-color="#878787"/>' +
          '<stop offset="100%" stop-color="#a8a8a8"/>' +
        '</linearGradient>' +
        '<filter id="arcShadow" x="-5%" y="-20%" width="110%" height="180%">' +
          '<feDropShadow dx="0" dy="6" stdDeviation="4.5" flood-color="#1e1810" flood-opacity=".14"/>' +
        '</filter>' +
      '</defs>' +
      // Clean brushed-steel header anchor brackets (flush with header bottom)
      '<rect x="' + (xStart - 10).toFixed(1) + '" y="-2" width="20" height="9" rx="3" fill="url(#arcMetal)" stroke="rgba(0,0,0,.18)" stroke-width=".7"/>' +
      '<rect x="' + (xEnd - 10).toFixed(1) + '" y="-2" width="20" height="9" rx="3" fill="url(#arcMetal)" stroke="rgba(0,0,0,.18)" stroke-width=".7"/>' +
      // Curved brushed-steel rail descending directly from the header
      '<path d="M ' + xStart.toFixed(1) + ' 0 Q ' + (w / 2).toFixed(1) + ' ' + ctrlY.toFixed(1) + ' ' + xEnd.toFixed(1) + ' 0" ' +
            'fill="none" stroke="url(#arcMetal)" stroke-width="9" stroke-linecap="round" filter="url(#arcShadow)"/>' +
      '<path d="M ' + xStart.toFixed(1) + ' -1.5 Q ' + (w / 2).toFixed(1) + ' ' + (ctrlY - 1.5).toFixed(1) + ' ' + xEnd.toFixed(1) + ' -1.5" ' +
            'fill="none" stroke="rgba(255,255,255,.72)" stroke-width="1.5" stroke-linecap="round"/>';
  }

  /* ---------------- Center Product Meta ---------------- */
  function syncCenterMeta(animate) {
    var item = items[activeIdx];
    var p = item.product;

    var apply = function () {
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
    if (detailMode) return;
    closeAllSizePickers();
    var diff = wrapOffset(idx, pos);
    targetPos = pos + diff;
  }

  function stepBy(dir) {
    if (detailMode) return;
    closeAllSizePickers();
    targetPos = Math.round(targetPos) + dir;
  }

  /* ---------------- Inline 2-Column Mini Single-Product Gallery Card ---------------- */
  function renderMiniGallery(product, col) {
    var src = col.gallery || col.image;
    miniGallery.innerHTML =
      (product.badge ? '<span class="mini-gallery-badge">' + esc(product.badge) + '</span>' : '') +
      '<img class="mini-gallery-img" src="' + src + '" alt="' + esc(product.name + ' - ' + col.name) + '" draggable="false">';
  }

  function openMiniSingle(item) {
    if (detailMode) return;
    closeAllSizePickers();
    detailMode = true;
    hero.classList.add('is-detail');
    miniSingle.setAttribute('aria-hidden', 'false');

    var p = item.product;
    var initialCol = getColor(p, item.color);
    miniFullLink.href = productUrl(p, initialCol.name);
    renderMiniGallery(p, initialCol);

    var picker = Picker.create(p, {
      color: item.color,
      compact: false,
      onColorChange: function (col) {
        item.color = col.name;
        item.mediaEl.innerHTML = Garment.renderProduct(p, col);
        renderMiniGallery(p, col);
        miniFullLink.href = productUrl(p, col.name);
      },
      onAdd: function (r) {
        CartUI.toast(
          '<span class="toast-dot" style="background:' + r.color.hex + '"></span>' +
          '<span><strong>' + esc(r.product.name) + '</strong> added<br><small>' + esc(r.color.name) + ' / ' + esc(r.size) +
          (r.qty > 1 ? ' × ' + r.qty : '') + '</small></span>' +
          '<button type="button" class="toast-link" data-open-cart>View cart</button>'
        );
      }
    });

    miniBody.innerHTML =
      '<div class="mini-header">' +
        '<div class="mini-title-row">' +
          '<h2 class="mini-title">' + esc(p.name) + '</h2>' +
          '<div class="mini-price">' + money(p.price) + '</div>' +
        '</div>' +
        '<p class="mini-desc">' + esc(p.description) + '</p>' +
      '</div>';
    miniBody.appendChild(picker.el);

    var ul = document.createElement('ul');
    ul.className = 'mini-specs';
    ul.innerHTML = p.details.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('');
    miniBody.appendChild(ul);

    var trust = document.createElement('div');
    trust.className = 'mini-trust';
    trust.innerHTML = '<span>Free shipping over ' + money(STORE.freeShippingAt) + '</span><span>·</span><span>Free 30-day returns</span>';
    miniBody.appendChild(trust);

    setTimeout(function () { miniBack.focus(); }, 80);
  }

  function closeMiniSingle() {
    if (!detailMode) return;
    detailMode = false;
    hero.classList.remove('is-detail');
    miniSingle.setAttribute('aria-hidden', 'true');
  }

  /* ---------------- Smooth 60fps Curved Rail Loop (ZERO Wobble/Sway) ---------------- */
  function tick() {
    if (!isDragging && !detailMode) {
      var diff = targetPos - pos;
      if (Math.abs(diff) > 0.0005) {
        pos += diff * (reduceMotion ? 0.45 : 0.13);
      } else {
        pos = targetPos;
      }
    }

    // Smoothly interpolate detail mode progress (0 = rail, 1 = mini single split-view)
    var targetDetail = detailMode ? 1 : 0;
    var dDiff = targetDetail - detailProgress;
    if (Math.abs(dDiff) > 0.001) {
      detailProgress += dDiff * (reduceMotion ? 0.5 : 0.14);
    } else {
      detailProgress = targetDetail;
    }

    var nearest = mod(Math.round(pos), N);
    if (nearest !== activeIdx && !detailMode) {
      closeAllSizePickers();
      activeIdx = nearest;
      syncCenterMeta(true);
    }

    var cx = geo.w / 2;
    var mobile = mqMobile.matches;

    for (var i = 0; i < N; i++) {
      var it = items[i];
      var offset = wrapOffset(i, pos);
      var dist = Math.abs(offset);

      var sign = offset < 0 ? -1 : 1;
      var easedOffset = sign * (dist - 0.04 * dist * dist);
      var hx = cx + easedOffset * geo.spacing;
      var hy = railY(hx);
      var scale = 0.54 + 0.64 * Math.exp(-dist * dist * 0.36);

      var isCenter = (i === activeIdx && dist < 0.35);
      var opacity = dist > 2.85 ? Math.max(0, 1 - (dist - 2.85) / 0.55) : 1;

      // In Mini Single mode: smoothly fade out ALL hanging garments & hangers so only the clean Gallery Card is shown
      if (detailProgress > 0.001) {
        opacity = opacity * (1 - detailProgress);
        hx += sign * 50 * detailProgress;
      }

      var tx = hx - geo.itemW * 0.54;
      var ty = hy - geo.itemH * 0.04;
      var zIndex = i === activeIdx ? 110 : Math.round(90 - dist * 18);

      it.li.classList.toggle('is-center', isCenter);
      it.li.style.zIndex = zIndex;
      it.li.style.opacity = opacity.toFixed(3);
      it.li.style.pointerEvents = opacity < 0.15 ? 'none' : 'auto';
      it.li.style.transform =
        'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0) scale(' + scale.toFixed(3) + ')';
    }

    requestAnimationFrame(tick);
  }

  /* ---------------- Interactions ---------------- */
  function bindStage() {
    // Inline hover Add-to-cart & instant size selection clicks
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
      if (detailMode || e.button !== 0 || e.target.closest('.quick-overlay') || e.target.closest('.mini-single')) return;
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
            // Open inline Mini Single Product right inside the slider!
            openMiniSingle(items[idx]);
          } else {
            goToIndex(idx);
          }
        }
      }
    }

    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    // Clicking the center product title also opens Mini Single Product inside the slider
    centerTitle.addEventListener('click', function () {
      openMiniSingle(items[activeIdx]);
    });

    miniBack.addEventListener('click', closeMiniSingle);

    document.addEventListener('pointerdown', function (e) {
      if (!e.target.closest('.quick-overlay')) closeAllSizePickers();
    });

    document.getElementById('arcPrev').addEventListener('click', function () { stepBy(-1); });
    document.getElementById('arcNext').addEventListener('click', function () { stepBy(1); });

    document.addEventListener('keydown', function (e) {
      if (document.getElementById('cartDrawer').classList.contains('is-open')) return;
      if (e.key === 'Escape') {
        if (detailMode) closeMiniSingle();
        else closeAllSizePickers();
        return;
      }
      if (detailMode) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepBy(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); stepBy(1); }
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
    hero = document.getElementById('hero');
    stage = document.getElementById('arcStage');
    rail = document.getElementById('rail');
    arcRailSvg = document.getElementById('arcRailSvg');
    centerMeta = document.getElementById('centerMeta');
    centerTitle = document.getElementById('centerTitle');
    centerTitleText = centerTitle.querySelector('.center-title-text');
    centerPrice = document.getElementById('centerPrice');
    centerCount = document.getElementById('centerCount');
    centerPips = document.getElementById('centerPips');
    miniSingle = document.getElementById('miniSingle');
    miniGallery = document.getElementById('miniGallery');
    miniBody = document.getElementById('miniBody');
    miniBack = document.getElementById('miniBack');
    miniFullLink = document.getElementById('miniFullLink');
    qa = document.getElementById('quickAdd');
    qaBackdrop = document.getElementById('qaBackdrop');

    buildRail();
    measureAndDrawRail();
    syncCenterMeta(false);
    renderCollection();
    bindStage();
    bindCollection();

    requestAnimationFrame(tick);
  }

  document.addEventListener('DOMContentLoaded', function () {
    CartUI.init();
    init();
  });
})();
