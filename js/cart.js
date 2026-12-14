/* =========================================================
   Cart store (localStorage) + cart drawer UI + toast + fly-to-cart
   ========================================================= */
(function () {
  var listeners = [];
  var items = load();

  function load() {
    try { return JSON.parse(localStorage.getItem(STORE.cartKey)) || []; }
    catch (e) { return []; }
  }
  function save() {
    try { localStorage.setItem(STORE.cartKey, JSON.stringify(items)); } catch (e) {}
    listeners.forEach(function (fn) { fn(items); });
  }
  function keyOf(i) { return i.id + '|' + i.color + '|' + i.size; }

  var Cart = {
    items: function () { return items.slice(); },
    add: function (item) {
      var k = keyOf(item);
      var existing = items.find(function (i) { return keyOf(i) === k; });
      if (existing) existing.qty = Math.min(99, existing.qty + item.qty);
      else items.push({ id: item.id, color: item.color, size: item.size, qty: item.qty });
      save();
    },
    setQty: function (key, qty) {
      items = items.map(function (i) { if (keyOf(i) === key) i.qty = qty; return i; })
                   .filter(function (i) { return i.qty > 0; });
      save();
    },
    remove: function (key) { items = items.filter(function (i) { return keyOf(i) !== key; }); save(); },
    count: function () { return items.reduce(function (s, i) { return s + i.qty; }, 0); },
    subtotal: function () {
      return items.reduce(function (s, i) {
        var p = getProduct(i.id); return s + (p ? p.price * i.qty : 0);
      }, 0);
    },
    onChange: function (fn) { listeners.push(fn); },
    keyOf: keyOf
  };
  window.Cart = Cart;

  // keep tabs in sync
  window.addEventListener('storage', function (e) {
    if (e.key === STORE.cartKey) { items = load(); listeners.forEach(function (fn) { fn(items); }); }
  });

  /* ---------------- UI ---------------- */
  var drawer, list, empty, subtotalEl, countEls, shipBar, shipText, lastFocus;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function renderCart() {
    var all = Cart.items();
    var count = Cart.count();
    countEls.forEach(function (el) {
      el.textContent = count;
      el.classList.toggle('is-empty', count === 0);
    });
    var title = drawer.querySelector('.drawer-count');
    if (title) title.textContent = count ? '(' + count + ')' : '';

    empty.hidden = all.length > 0;
    drawer.querySelector('.drawer-foot').hidden = all.length === 0;

    list.innerHTML = all.map(function (i) {
      var p = getProduct(i.id); if (!p) return '';
      var col = getColor(p, i.color);
      var k = Cart.keyOf(i);
      return '<li class="cart-item" data-key="' + esc(k) + '">' +
        '<a class="cart-thumb" href="' + productUrl(p, col.name) + '">' + Garment.renderProduct(p, col, { plain: true }) + '</a>' +
        '<div class="cart-meta">' +
          '<a class="cart-name" href="' + productUrl(p, col.name) + '">' + esc(p.name) + '</a>' +
          '<div class="cart-variant">' + esc(col.name) + ' / ' + esc(i.size) + '</div>' +
          '<div class="cart-row">' +
            '<div class="qty qty--sm" aria-label="Quantity">' +
              '<button type="button" data-act="dec" aria-label="Decrease quantity">−</button>' +
              '<span>' + i.qty + '</span>' +
              '<button type="button" data-act="inc" aria-label="Increase quantity">+</button>' +
            '</div>' +
            '<button type="button" class="cart-remove" data-act="remove">Remove</button>' +
          '</div>' +
        '</div>' +
        '<div class="cart-price">' + money(p.price * i.qty) + '</div>' +
      '</li>';
    }).join('');

    var sub = Cart.subtotal();
    subtotalEl.textContent = money(sub);
    var left = STORE.freeShippingAt - sub;
    shipBar.style.width = Math.min(100, (sub / STORE.freeShippingAt) * 100) + '%';
    shipText.innerHTML = left > 0
      ? 'You\'re <strong>' + money(left) + '</strong> away from free shipping'
      : 'You\'ve unlocked <strong>free shipping</strong> 🎉';
  }

  function openDrawer() {
    lastFocus = document.activeElement;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('no-scroll');
    setTimeout(function () { drawer.querySelector('.drawer-close').focus(); }, 50);
  }
  function closeDrawer() {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('no-scroll');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* toast */
  var toastTimer;
  function toast(html) {
    var t = document.getElementById('toast');
    t.innerHTML = html;
    t.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-visible'); }, 3800);
    var btn = t.querySelector('[data-open-cart]');
    if (btn) btn.addEventListener('click', function () { t.classList.remove('is-visible'); openDrawer(); });
  }

  /* fly a coloured dot from an element to the cart icon */
  function flyToCart(fromEl, hex) {
    var target = document.querySelector('.cart-btn');
    if (!fromEl || !target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return bump();
    var a = fromEl.getBoundingClientRect(), b = target.getBoundingClientRect();
    var dot = document.createElement('span');
    dot.className = 'fly-dot';
    dot.style.background = hex;
    dot.style.left = (a.left + a.width / 2 - 9) + 'px';
    dot.style.top = (a.top + a.height / 2 - 9) + 'px';
    document.body.appendChild(dot);
    var dx = (b.left + b.width / 2) - (a.left + a.width / 2);
    var dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    var anim = dot.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: 'translate(' + dx * 0.5 + 'px,' + (dy - 120) + 'px) scale(1.25)', opacity: 1, offset: 0.55 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.4)', opacity: 0.6 }
    ], { duration: 750, easing: 'cubic-bezier(.5,0,.3,1)' });
    anim.onfinish = function () { dot.remove(); bump(); };
  }
  function bump() {
    var b = document.querySelector('.cart-btn');
    if (!b) return;
    b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  }

  function init() {
    drawer = document.getElementById('cartDrawer');
    list = drawer.querySelector('.cart-list');
    empty = drawer.querySelector('.cart-empty');
    subtotalEl = drawer.querySelector('.cart-subtotal');
    shipBar = drawer.querySelector('.ship-bar span');
    shipText = drawer.querySelector('.ship-text');
    countEls = Array.prototype.slice.call(document.querySelectorAll('.cart-count'));

    document.querySelectorAll('.cart-btn').forEach(function (b) { b.addEventListener('click', openDrawer); });
    drawer.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeDrawer); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeDrawer();
    });

    list.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]'); if (!btn) return;
      var li = btn.closest('.cart-item'); var key = li.dataset.key;
      var item = Cart.items().find(function (i) { return Cart.keyOf(i) === key; });
      if (!item) return;
      if (btn.dataset.act === 'inc') Cart.setQty(key, Math.min(99, item.qty + 1));
      if (btn.dataset.act === 'dec') Cart.setQty(key, item.qty - 1);
      if (btn.dataset.act === 'remove') Cart.remove(key);
    });

    drawer.querySelector('.checkout-btn').addEventListener('click', function () {
      toast('Checkout is a demo here. Connect it to your store\'s checkout.');
    });

    Cart.onChange(renderCart);
    renderCart();
  }

  window.CartUI = { init: init, open: openDrawer, close: closeDrawer, toast: toast, fly: flyToCart, esc: esc };
})();
