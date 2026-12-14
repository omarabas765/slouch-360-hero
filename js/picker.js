/* =========================================================
   Variant picker (colour + size + qty + add to cart)
   Shared by the hero quick-add popover and the product page.
   ========================================================= */
(function () {
  var esc = function (s) { return CartUI.esc(s); };

  function create(product, opts) {
    opts = opts || {};
    var state = {
      color: getColor(product, opts.color).name,
      size: null,
      qty: 1
    };
    var el = document.createElement('div');
    el.className = 'picker' + (opts.compact ? ' picker--compact' : '');
    var uid = 'pk' + Math.random().toString(36).slice(2, 8);

    el.innerHTML =
      '<div class="pk-group">' +
        '<div class="pk-label"><span>Color</span><span class="pk-value pk-color-value"></span></div>' +
        '<div class="pk-swatches" role="radiogroup" aria-label="Color">' +
          product.colors.map(function (c) {
            return '<button type="button" class="swatch" role="radio" data-color="' + esc(c.name) + '" ' +
                   'aria-label="' + esc(c.name) + '" title="' + esc(c.name) + '" style="--c:' + c.hex + '"></button>';
          }).join('') +
        '</div>' +
      '</div>' +
      '<div class="pk-group">' +
        '<div class="pk-label"><span>Size</span><span class="pk-value pk-size-value">Select a size</span></div>' +
        '<div class="pk-sizes" role="radiogroup" aria-label="Size" id="' + uid + '-sizes">' +
          product.sizes.map(function (s) {
            return '<button type="button" class="size" role="radio" data-size="' + esc(s) + '">' + esc(s) + '</button>';
          }).join('') +
        '</div>' +
        '<p class="pk-error" role="alert" hidden>Please choose a size first</p>' +
      '</div>' +
      '<div class="pk-actions">' +
        '<div class="qty" aria-label="Quantity">' +
          '<button type="button" data-q="-1" aria-label="Decrease quantity">−</button>' +
          '<span class="qty-val" aria-live="polite">1</span>' +
          '<button type="button" data-q="1" aria-label="Increase quantity">+</button>' +
        '</div>' +
        '<button type="button" class="btn-add"><span class="btn-add-label">Add to cart</span><span class="btn-add-price"></span></button>' +
      '</div>';

    var swatches = el.querySelectorAll('.swatch');
    var sizes = el.querySelectorAll('.size');
    var err = el.querySelector('.pk-error');
    var addBtn = el.querySelector('.btn-add');

    function soldOut(size) {
      var list = (product.soldOut && product.soldOut[state.color]) || [];
      return list.indexOf(size) !== -1;
    }

    function sync() {
      swatches.forEach(function (b) {
        var on = b.dataset.color === state.color;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-checked', on);
        b.tabIndex = on ? 0 : -1;
      });
      if (state.size && soldOut(state.size)) state.size = null;
      var anyChecked = false;
      sizes.forEach(function (b) {
        var so = soldOut(b.dataset.size);
        var on = b.dataset.size === state.size;
        if (on) anyChecked = true;
        b.disabled = so;
        b.classList.toggle('is-soldout', so);
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-checked', on);
        b.setAttribute('aria-label', b.dataset.size + (so ? ' – sold out' : ''));
      });
      // roving tabindex for size radios
      var firstFocusable = null;
      sizes.forEach(function (b) {
        if (!b.disabled && !firstFocusable) firstFocusable = b;
        b.tabIndex = -1;
      });
      sizes.forEach(function (b) { if (b.classList.contains('is-active')) b.tabIndex = 0; });
      if (!anyChecked && firstFocusable) firstFocusable.tabIndex = 0;

      el.querySelector('.pk-color-value').textContent = state.color;
      el.querySelector('.pk-size-value').textContent = state.size || 'Select a size';
      el.querySelector('.qty-val').textContent = state.qty;
      el.querySelector('.btn-add-price').textContent = money(product.price * state.qty);
      if (state.size) err.hidden = true;
    }

    function setColor(name, silent) {
      state.color = getColor(product, name).name;
      sync();
      if (!silent && opts.onColorChange) opts.onColorChange(getColor(product, state.color));
    }

    // radio-group keyboard support
    function arrowNav(group, selector, e, pick) {
      var keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      if (!(e.key in keys)) return;
      e.preventDefault();
      var btns = Array.prototype.slice.call(group.querySelectorAll(selector)).filter(function (b) { return !b.disabled; });
      var i = btns.indexOf(document.activeElement);
      var next = btns[(i + keys[e.key] + btns.length) % btns.length];
      next.focus(); pick(next);
    }

    var swGroup = el.querySelector('.pk-swatches');
    swGroup.addEventListener('click', function (e) {
      var b = e.target.closest('.swatch'); if (b) setColor(b.dataset.color);
    });
    swGroup.addEventListener('keydown', function (e) {
      arrowNav(swGroup, '.swatch', e, function (b) { setColor(b.dataset.color); });
    });

    var szGroup = el.querySelector('.pk-sizes');
    szGroup.addEventListener('click', function (e) {
      var b = e.target.closest('.size'); if (!b || b.disabled) return;
      state.size = b.dataset.size; sync();
    });
    szGroup.addEventListener('keydown', function (e) {
      arrowNav(szGroup, '.size', e, function (b) { state.size = b.dataset.size; sync(); });
    });

    el.querySelector('.qty').addEventListener('click', function (e) {
      var b = e.target.closest('[data-q]'); if (!b) return;
      state.qty = Math.max(1, Math.min(99, state.qty + parseInt(b.dataset.q, 10)));
      sync();
    });

    addBtn.addEventListener('click', function () {
      if (!state.size) {
        err.hidden = false;
        szGroup.classList.remove('shake'); void szGroup.offsetWidth; szGroup.classList.add('shake');
        var first = szGroup.querySelector('.size:not(:disabled)');
        if (first) first.focus();
        return;
      }
      var col = getColor(product, state.color);
      Cart.add({ id: product.id, color: col.name, size: state.size, qty: state.qty });
      CartUI.fly(addBtn, col.hex);
      addBtn.classList.add('is-added');
      addBtn.querySelector('.btn-add-label').textContent = 'Added ✓';
      setTimeout(function () {
        addBtn.classList.remove('is-added');
        addBtn.querySelector('.btn-add-label').textContent = 'Add to cart';
      }, 1500);
      if (opts.onAdd) opts.onAdd({ product: product, color: col, size: state.size, qty: state.qty });
    });

    sync();
    return {
      el: el,
      state: state,
      setColor: setColor,
      focusFirst: function () {
        var b = el.querySelector('.swatch.is-active') || el.querySelector('.swatch');
        if (b) b.focus();
      }
    };
  }

  window.Picker = { create: create };
})();
