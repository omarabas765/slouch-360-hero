/* =========================================================
   Product page – reads ?id=…&color=… from the URL
   ========================================================= */
(function () {
  var esc = function (s) { return CartUI.esc(s); };

  function notFound(main) {
    document.title = 'Not found — RAIL/STUDIO';
    main.innerHTML =
      '<div class="pdp-missing">' +
        '<h1>This piece isn\'t on the rail.</h1>' +
        '<p>It may have sold out or the link is wrong.</p>' +
        '<a class="btn btn-primary" href="index.html">Back to the rail <span class="arrow" aria-hidden="true">→</span></a>' +
      '</div>';
  }

  function render() {
    var main = document.getElementById('pdp');
    var params = new URLSearchParams(location.search);
    var product = getProduct(params.get('id'));
    if (!product) return notFound(main);

    var color = getColor(product, params.get('color'));
    document.title = product.name + ' — RAIL/STUDIO';

    var others = PRODUCTS.filter(function (p) { return p.id !== product.id; });

    main.innerHTML =
      '<nav class="crumbs" aria-label="Breadcrumb">' +
        '<a href="index.html">Home</a><span aria-hidden="true">/</span>' +
        '<a href="index.html">New in</a><span aria-hidden="true">/</span>' +
        '<span aria-current="page">' + esc(product.name) + '</span>' +
      '</nav>' +
      '<div class="pdp-grid">' +
        '<div class="pdp-stage">' +
          '<span class="pdp-word" aria-hidden="true">' + esc(product.type) + '</span>' +
          '<div class="pdp-rail" aria-hidden="true"></div>' +
          '<div class="pdp-hanger"><div class="pdp-garment" role="img" aria-label="' + esc(product.name + ' in ' + color.name) + '">' +
            Garment.renderProduct(product, color) +
          '</div></div>' +
          '<p class="pdp-stage-hint">Hover to give it a swing</p>' +
        '</div>' +
        '<div class="pdp-info">' +
          (product.badge ? '<span class="pdp-badge">' + esc(product.badge) + '</span>' : '') +
          '<h1 class="pdp-title">' + esc(product.name) + '</h1>' +
          '<div class="pdp-price">' + money(product.price) + '</div>' +
          '<p class="pdp-desc">' + esc(product.description) + '</p>' +
          '<div id="pdpPicker"></div>' +
          '<ul class="pdp-perks">' +
            '<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/></svg>Free shipping over ' + money(STORE.freeShippingAt) + '</li>' +
            '<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/></svg>Free 30-day returns</li>' +
          '</ul>' +
          '<div class="pdp-acc">' +
            '<details open><summary>Details</summary><ul>' +
              product.details.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') +
            '</ul></details>' +
            '<details><summary>Size &amp; fit</summary><p>Model is 185 cm and wears size L. If you\'re between sizes, size down for a cleaner fit or stay true to size for the intended relaxed look.</p></details>' +
            '<details><summary>Shipping &amp; returns</summary><p>Orders ship within 1–2 business days. Free returns within 30 days on unworn items with tags attached.</p></details>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<section class="more" aria-labelledby="moreTitle">' +
        '<h2 id="moreTitle">More from the rail</h2>' +
        '<ul class="more-grid">' +
          others.map(function (p) {
            var c = p.colors[0];
            return '<li><a class="more-card" href="' + productUrl(p) + '">' +
              '<div class="more-thumb">' + Garment.renderProduct(p, c, { plain: true }) + '</div>' +
              '<span class="more-name">' + esc(p.name) + '</span>' +
              '<span class="more-price">' + money(p.price) + '</span>' +
            '</a></li>';
          }).join('') +
        '</ul>' +
      '</section>';

    var hanger = main.querySelector('.pdp-hanger');
    var garment = main.querySelector('.pdp-garment');
    var swing = Swing.attach(hanger, { stiffness: 0.01, damping: 0.03 });

    var picker = Picker.create(product, {
      color: color.name,
      onColorChange: function (c) {
        garment.innerHTML = Garment.renderProduct(product, c);
        garment.setAttribute('aria-label', product.name + ' in ' + c.name);
        swing.impulse(0.8);
        history.replaceState(null, '', productUrl(product, c.name));
      },
      onAdd: function (r) {
        swing.impulse(1.2);
        CartUI.toast(
          '<span class="toast-dot" style="background:' + r.color.hex + '"></span>' +
          '<span><strong>' + esc(r.product.name) + '</strong> added<br><small>' + esc(r.color.name) + ' / ' + esc(r.size) +
          (r.qty > 1 ? ' × ' + r.qty : '') + '</small></span>' +
          '<button type="button" class="toast-link" data-open-cart>View cart</button>'
        );
      }
    });
    document.getElementById('pdpPicker').appendChild(picker.el);

    var lastX = 0, speed = 0;
    hanger.addEventListener('pointermove', function (e) { speed = e.clientX - lastX; lastX = e.clientX; });
    hanger.addEventListener('pointerenter', function () { swing.impulse(speed * 0.06 || 0.5); });
    hanger.addEventListener('click', function () { swing.impulse(0.9); });
    setTimeout(function () { swing.impulse(-1); }, 250);
  }

  document.addEventListener('DOMContentLoaded', function () {
    CartUI.init();
    render();
  });
})();
