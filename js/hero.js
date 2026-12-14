/* =========================================================
   Hero: Full-width Horizontal Hanging Clothing Rail
   - HD transparent cutout garments hanging on contoured hangers
   - Pendulum sway on hover/brush across the rail
   - Live color preview dots + Add to cart variations popover
   - Clickable product title & garment -> product.html
   - Collection grid with category filters below
   ========================================================= */
(function () {
  var esc = function (s) { return CartUI.esc(s); };
  var rail, hero, qa, qaBackdrop, items = [], current = null, lastTrigger = null;
  var mqSheet = window.matchMedia('(max-width: 760px)');

  function renderRail() {
    rail.innerHTML = PRODUCTS.map(function (p, i) {
      var c = p.colors[0];
      return '<li class="rail-item" data-id="' + p.id + '" style="--i:' + i + '">' +
        '<div class="hanger">' +
          '<a class="garment" href="' + productUrl(p, c.name) + '" aria-label="View ' + esc(p.name) + '">' +
            Garment.renderProduct(p, c) +
          '</a>' +
          (p.badge ? '<span class="hang-tag" aria-hidden="true"><span>' + esc(p.badge) + '</span></span>' : '') +
        '</div>' +
        '<div class="item-info">' +
          '<a class="item-name" href="' + productUrl(p, c.name) + '">' + esc(p.name) + '</a>' +
          '<div class="item-meta">' +
            '<span class="item-price">' + money(p.price) + '</span>' +
            '<span class="item-dots" role="group" aria-label="Preview colors">' +
              p.colors.map(function (col, ci) {
                return '<button type="button" class="dot' + (ci === 0 ? ' is-active' : '') + '" data-color="' + esc(col.name) + '" ' +
                       'style="--c:' + col.hex + '" aria-label="Preview ' + esc(col.name) + '" title="' + esc(col.name) + '"></button>';
              }).join('') +
            '</span>' +
          '</div>' +
          '<button type="button" class="add-btn" aria-haspopup="dialog" aria-expanded="false">' +
            '<span class="add-btn-plus" aria-hidden="true">+</span> Add to cart' +
          '</button>' +
        '</div>' +
      '</li>';
    }).join('');

    items = Array.prototype.map.call(rail.querySelectorAll('.rail-item'), function (li) {
      var product = getProduct(li.dataset.id);
      var item = {
        li: li,
        product: product,
        color: product.colors[0].name,
        hanger: li.querySelector('.hanger'),
        garment: li.querySelector('.garment'),
        name: li.querySelector('.item-name'),
        addBtn: li.querySelector('.add-btn')
      };
      item.swing = Swing.attach(item.hanger);
      return item;
    });
  }

  function setItemColor(item, colorName) {
    var col = getColor(item.product, colorName);
    if (item.color === col.name) return;
    item.color = col.name;
    item.garment.innerHTML = Garment.renderProduct(item.product, col);
    var href = productUrl(item.product, col.name);
    item.garment.href = href;
    item.name.href = href;
    item.li.querySelectorAll('.dot').forEach(function (d) {
      d.classList.toggle('is-active', d.dataset.color === col.name);
    });
    item.swing.impulse(0.5);
  }

  /* ---------------- Rail Interactions ---------------- */
  function bindRail() {
    var lastX = 0, speed = 0;
    rail.addEventListener('pointermove', function (e) {
      speed = e.clientX - lastX; lastX = e.clientX;
    });

    items.forEach(function (item) {
      item.hanger.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        item.swing.impulse(speed * 0.085 || 0.35);
      });
      item.li.querySelectorAll('.dot').forEach(function (d) {
        d.addEventListener('click', function () {
          setItemColor(item, d.dataset.color);
          if (current === item && current.picker) current.picker.setColor(d.dataset.color, true);
        });
      });
      item.addBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (current === item) close();
        else open(item, item.addBtn, false);
      });
      item.li.addEventListener('animationend', function (e) {
        if (e.target === item.li) item.swing.impulse(-0.95);
      });
    });

    var scroller = document.getElementById('railScroller');
    var lastScroll = scroller.scrollLeft;
    scroller.addEventListener('scroll', function () {
      var d = scroller.scrollLeft - lastScroll; lastScroll = scroller.scrollLeft;
      items.forEach(function (it) { it.swing.impulse(-d * 0.012); });
      if (current && !qa.classList.contains('is-sheet')) position();
    }, { passive: true });
  }

  /* ---------------- Quick-Add Variations Popover ---------------- */
  function open(item, trigger, forceSheet) {
    if (current) close(true);
    current = item;
    lastTrigger = trigger;
    var p = item.product;

    var picker = Picker.create(p, {
      color: item.color,
      compact: true,
      onColorChange: function (col) {
        setItemColor(item, col.name);
        qa.querySelector('.qa-thumb').innerHTML = Garment.renderProduct(p, col, { plain: true });
        qa.querySelector('.qa-title').href = productUrl(p, col.name);
        qa.querySelector('.qa-view').href = productUrl(p, col.name);
      },
      onAdd: function (r) {
        item.swing.impulse(1.2);
        CartUI.toast(
          '<span class="toast-dot" style="background:' + r.color.hex + '"></span>' +
          '<span><strong>' + esc(r.product.name) + '</strong> added<br><small>' + esc(r.color.name) + ' / ' + esc(r.size) +
          (r.qty > 1 ? ' × ' + r.qty : '') + '</small></span>' +
          '<button type="button" class="toast-link" data-open-cart>View cart</button>'
        );
        setTimeout(function () { if (current === item) close(); }, 650);
      }
    });
    item.picker = picker;

    var col = getColor(p, item.color);
    qa.querySelector('.qa-body').innerHTML =
      '<div class="qa-head">' +
        '<div class="qa-thumb">' + Garment.renderProduct(p, col, { plain: true }) + '</div>' +
        '<div class="qa-head-text">' +
          '<a class="qa-title" id="qaTitle" href="' + productUrl(p, col.name) + '">' + esc(p.name) + '</a>' +
          '<div class="qa-price">' + money(p.price) + '</div>' +
        '</div>' +
      '</div>';
    qa.querySelector('.qa-body').appendChild(picker.el);

    var view = document.createElement('a');
    view.className = 'qa-view';
    view.href = productUrl(p, col.name);
    view.innerHTML = 'View full product page <span aria-hidden="true">→</span>';
    qa.querySelector('.qa-body').appendChild(view);

    if (trigger === item.addBtn) {
      item.addBtn.setAttribute('aria-expanded', 'true');
      item.li.classList.add('is-picking');
      rail.classList.add('has-picking');
    }

    qa.hidden = false;
    var sheet = Boolean(forceSheet) || mqSheet.matches;
    qa.classList.toggle('is-sheet', sheet);
    qaBackdrop.hidden = !sheet;
    if (sheet) document.documentElement.classList.add('no-scroll');
    position();
    requestAnimationFrame(function () {
      qa.classList.add('is-open');
      qaBackdrop.classList.add('is-open');
    });
    setTimeout(function () { picker.focusFirst(); }, 60);
  }

  function close(instant) {
    if (!current) return;
    current.addBtn.setAttribute('aria-expanded', 'false');
    current.li.classList.remove('is-picking');
    current.picker = null;
    rail.classList.remove('has-picking');
    var wasFocusInside = qa.contains(document.activeElement);
    current = null;
    qa.classList.remove('is-open');
    qaBackdrop.classList.remove('is-open');
    document.documentElement.classList.remove('no-scroll');
    var done = function () { if (!current) { qa.hidden = true; qaBackdrop.hidden = true; } };
    if (instant) done(); else setTimeout(done, 220);
    if (wasFocusInside && lastTrigger) lastTrigger.focus();
  }

  function position() {
    if (!current) return;
    if (qa.classList.contains('is-sheet')) {
      qa.style.left = qa.style.top = '';
      return;
    }
    var h = hero.getBoundingClientRect();
    var g = current.hanger.getBoundingClientRect();
    var b = current.addBtn.getBoundingClientRect();
    var w = qa.offsetWidth, ph = qa.offsetHeight;
    var center = g.left + g.width / 2 - h.left;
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
    qa.querySelector('.qa-close').addEventListener('click', function () { close(); });
    qaBackdrop.addEventListener('click', function () { close(); });
    document.addEventListener('pointerdown', function (e) {
      if (!current) return;
      if (qa.contains(e.target) || e.target.closest('.add-btn') || e.target.closest('.col-quick-btn') || e.target.closest('.dot') || e.target.closest('.toast')) return;
      close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && current) close();
    });
    window.addEventListener('resize', function () {
      if (!current) return;
      var sheet = mqSheet.matches;
      qa.classList.toggle('is-sheet', sheet);
      qaBackdrop.hidden = !sheet;
      position();
    });
  }

  /* ---------------- Collection Grid ---------------- */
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
        if (item) open(item, qBtn, true);
      }
    });
  }

  function init() {
    hero = document.querySelector('.hero');
    rail = document.getElementById('rail');
    qa = document.getElementById('quickAdd');
    qaBackdrop = document.getElementById('qaBackdrop');
    renderRail();
    renderCollection();
    bindRail();
    bindCollection();
    bindQuickAdd();
    requestAnimationFrame(function () { hero.classList.add('is-ready'); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    CartUI.init();
    init();
  });
})();
