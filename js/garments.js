/* =========================================================
   Garment renderer: realistic garments on a wooden hanger,
   drawn as SVG so the colour can change live per variation.
   viewBox 0 0 300 400 – hook/rail point is at (162, 16).
   ========================================================= */
(function () {
  var uid = 0;

  /* ---------- colour helpers ---------- */
  function hexToRgb(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(function (v) {
      v = Math.max(0, Math.min(255, Math.round(v)));
      return (v < 16 ? '0' : '') + v.toString(16);
    }).join('');
  }
  // amt < 0 darkens towards black, > 0 lightens towards white
  function shade(hex, amt) {
    var c = hexToRgb(hex), t = amt < 0 ? 0 : 255, p = Math.abs(amt);
    return rgbToHex(c[0] + (t - c[0]) * p, c[1] + (t - c[1]) * p, c[2] + (t - c[2]) * p);
  }
  function luminance(hex) {
    var c = hexToRgb(hex);
    return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
  }
  // mirror an absolute path (M L C Q Z only) around x = 150
  function mirror(d) {
    var i = 0;
    return d.replace(/-?\d*\.?\d+/g, function (n) {
      var out = (i % 2 === 0) ? String(+(300 - parseFloat(n)).toFixed(2)) : n;
      i++;
      return out;
    });
  }

  /* ---------- shared defs (injected once into the page) ---------- */
  function ensureDefs() {
    if (document.getElementById('garment-defs')) return;
    var div = document.createElement('div');
    div.innerHTML =
      '<svg id="garment-defs" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
        '<linearGradient id="gShadeX" x1="0" x2="1" y1="0" y2="0">' +
          '<stop offset="0" stop-color="#000" stop-opacity=".26"/>' +
          '<stop offset=".16" stop-color="#000" stop-opacity="0"/>' +
          '<stop offset=".42" stop-color="#fff" stop-opacity=".06"/>' +
          '<stop offset=".84" stop-color="#000" stop-opacity="0"/>' +
          '<stop offset="1" stop-color="#000" stop-opacity=".3"/>' +
        '</linearGradient>' +
        '<linearGradient id="gShadeY" x1="0" x2="0" y1="0" y2="1">' +
          '<stop offset="0" stop-color="#fff" stop-opacity=".1"/>' +
          '<stop offset=".35" stop-color="#fff" stop-opacity="0"/>' +
          '<stop offset="1" stop-color="#000" stop-opacity=".2"/>' +
        '</linearGradient>' +
        '<linearGradient id="gWood" x1="0" x2="0" y1="0" y2="1">' +
          '<stop offset="0" stop-color="#d9b48a"/><stop offset=".55" stop-color="#b98a5c"/><stop offset="1" stop-color="#8f6440"/>' +
        '</linearGradient>' +
        '<linearGradient id="gMetal" x1="0" x2="1" y1="0" y2="1">' +
          '<stop offset="0" stop-color="#f4f4f4"/><stop offset=".45" stop-color="#9b9b9b"/><stop offset=".7" stop-color="#e2e2e2"/><stop offset="1" stop-color="#6f6f6f"/>' +
        '</linearGradient>' +
        '<radialGradient id="gBrass" cx=".35" cy=".35" r=".7">' +
          '<stop offset="0" stop-color="#f0d29a"/><stop offset=".6" stop-color="#b08447"/><stop offset="1" stop-color="#6e4f25"/>' +
        '</radialGradient>' +
        '<filter id="gSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>' +
        '<filter id="gSoft2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>' +
        '<filter id="gNoise" x="0" y="0" width="100%" height="100%">' +
          '<feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch" result="n"/>' +
          '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 1.05"/>' +
        '</filter>' +
        '<pattern id="gTwill" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)">' +
          '<rect width="5" height="1.6" fill="#fff" fill-opacity=".09"/>' +
        '</pattern>' +
        '<pattern id="gKnit" width="6" height="7" patternUnits="userSpaceOnUse">' +
          '<path d="M0 0 L3 3.5 L6 0 M0 3.5 L3 7 L6 3.5" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".9"/>' +
        '</pattern>' +
        '<pattern id="gRib" width="3.2" height="10" patternUnits="userSpaceOnUse">' +
          '<rect width="1.3" height="10" fill="#000" fill-opacity=".16"/>' +
        '</pattern>' +
        '<pattern id="gLinen" width="4" height="4" patternUnits="userSpaceOnUse">' +
          '<path d="M0 1.2 H4 M1.5 0 V4" stroke="#000" stroke-opacity=".06" stroke-width=".7"/>' +
        '</pattern>' +
      '</defs></svg>';
    document.body.appendChild(div.firstChild);
  }

  /* ---------- hanger ---------- */
  var HANGER_BACK =
    '<path d="M150 44 L40 90 Q34 94 38 98 L44 99 L150 57 L256 99 L262 98 Q266 94 260 90 Z" fill="url(#gWood)"/>' +
    '<path d="M150 44 L40 90" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>';
  var HOOK =
    '<path d="M150 44 L150 28 C150 9 174 7 174 23 C174 31 169 35 163 34" fill="none" stroke="url(#gMetal)" stroke-width="3.6" stroke-linecap="round"/>' +
    '<rect x="145.5" y="38" width="9" height="9" rx="2" fill="url(#gMetal)" stroke="#000" stroke-opacity=".2" stroke-width=".6"/>';

  /* ---------- garment shapes ---------- */
  var S = {};

  // Heavyweight boxy tee
  S.tee = function (c) {
    var body = 'M116 58 C128 74 172 74 184 58 L246 78 C258 82 266 92 270 104 L290 150 C278 158 264 163 252 166 L244 146 L246 372 C190 378 110 378 54 372 L56 146 L48 166 C36 163 22 158 10 150 L30 104 C34 92 42 82 54 78 Z';
    return {
      behind:
        '<path d="M116 58 C128 49 172 49 184 58 C172 74 128 74 116 58 Z" fill="' + c.darker + '"/>' +
        '<path d="M111 57 C125 44 175 44 189 57 L184 59 C170 50 130 50 116 59 Z" fill="' + c.dark + '"/>',
      parts: [body],
      folds:
        '<g filter="url(#gSoft)" fill="none" stroke-linecap="round">' +
          '<path d="M80 165 C88 235 80 305 92 372" stroke="#000" stroke-opacity=".13" stroke-width="13"/>' +
          '<path d="M220 165 C212 235 220 305 208 372" stroke="#000" stroke-opacity=".13" stroke-width="13"/>' +
          '<path d="M150 120 C146 210 156 290 150 372" stroke="#000" stroke-opacity=".05" stroke-width="16"/>' +
          '<path d="M58 150 C82 170 102 176 124 170" stroke="#000" stroke-opacity=".1" stroke-width="8"/>' +
          '<path d="M242 150 C218 170 198 176 176 170" stroke="#000" stroke-opacity=".1" stroke-width="8"/>' +
          '<path d="M112 120 C118 210 108 290 118 370" stroke="#fff" stroke-opacity=".1" stroke-width="18"/>' +
          '<path d="M188 120 C182 210 192 290 182 370" stroke="#fff" stroke-opacity=".1" stroke-width="18"/>' +
          '<path d="M118 80 C98 92 78 100 58 108" stroke="#000" stroke-opacity=".08" stroke-width="6"/>' +
          '<path d="M182 80 C202 92 222 100 242 108" stroke="#000" stroke-opacity=".08" stroke-width="6"/>' +
        '</g>',
      details:
        '<path d="M109 56 C123 84 177 84 191 56 L184 58 C172 74 128 74 116 58 Z" fill="' + c.hex + '"/>' +
        '<path d="M109 56 C123 84 177 84 191 56 L184 58 C172 74 128 74 116 58 Z" fill="#000" fill-opacity=".07"/>' +
        '<path d="M110 57 C124 84 176 84 190 57" fill="none" stroke="' + c.stitch + '" stroke-width=".9" stroke-dasharray="2.4 2"/>' +
        '<path d="M30 104 C40 122 52 138 56 146 M270 104 C260 122 248 138 244 146" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="1"/>' +
        '<path d="M14 142 C26 150 38 155 50 158 M286 142 C274 150 262 155 250 158" fill="none" stroke="' + c.stitch + '" stroke-width=".9" stroke-dasharray="2.4 2"/>' +
        '<path d="M55 362 C110 368 190 368 245 362" fill="none" stroke="' + c.stitch + '" stroke-width=".9" stroke-dasharray="2.4 2"/>'
    };
  };

  // Short-sleeve camp collar shirt
  S.shirt = function (c) {
    var body = 'M118 54 L150 100 L182 54 L244 76 C256 80 264 90 268 102 L287 152 C275 160 262 164 250 166 L243 146 L246 352 C246 372 236 378 214 378 C190 378 170 384 150 384 C130 384 110 378 86 378 C64 378 54 372 54 352 L57 146 L50 166 C38 164 25 160 13 152 L32 102 C36 90 44 80 56 76 Z';
    var collarL = 'M118 50 L150 100 L132 117 C120 105 106 89 99 72 C104 62 110 54 118 50 Z';
    var btn = '';
    [128, 172, 216, 260, 304, 348].forEach(function (y) {
      btn += '<circle cx="150" cy="' + y + '" r="3.8" fill="' + c.button + '" stroke="#000" stroke-opacity=".28" stroke-width=".7"/>' +
             '<circle cx="148.8" cy="' + y + '" r=".55" fill="#000" fill-opacity=".45"/><circle cx="151.2" cy="' + y + '" r=".55" fill="#000" fill-opacity=".45"/>';
    });
    return {
      behind:
        '<path d="M118 54 C130 47 170 47 182 54 L150 100 Z" fill="' + c.darker + '"/>' +
        '<path d="M113 54 C127 40 173 40 187 54 L182 58 C168 47 132 47 118 58 Z" fill="' + c.dark + '"/>',
      parts: [body],
      pattern: 'gLinen',
      folds:
        '<g filter="url(#gSoft)" fill="none" stroke-linecap="round">' +
          '<path d="M82 170 C90 240 80 310 94 376" stroke="#000" stroke-opacity=".12" stroke-width="12"/>' +
          '<path d="M218 170 C210 240 220 310 206 376" stroke="#000" stroke-opacity=".12" stroke-width="12"/>' +
          '<path d="M120 190 C126 250 116 310 124 376" stroke="#000" stroke-opacity=".07" stroke-width="9"/>' +
          '<path d="M60 150 C84 172 104 178 126 172" stroke="#000" stroke-opacity=".1" stroke-width="8"/>' +
          '<path d="M240 150 C216 172 196 178 174 172" stroke="#000" stroke-opacity=".1" stroke-width="8"/>' +
          '<path d="M104 130 C110 210 100 300 108 374" stroke="#fff" stroke-opacity=".13" stroke-width="16"/>' +
          '<path d="M194 130 C188 210 198 300 190 374" stroke="#fff" stroke-opacity=".13" stroke-width="16"/>' +
          '<path d="M232 260 C238 300 236 340 240 372" stroke="#fff" stroke-opacity=".08" stroke-width="10"/>' +
        '</g>',
      details:
        // placket
        '<path d="M144 100 V382 M156 100 V382" stroke="' + c.stitch + '" stroke-width=".9" stroke-dasharray="2.4 2"/>' +
        '<path d="M156 102 V382" stroke="#000" stroke-opacity=".14" stroke-width="1.2"/>' +
        btn +
        // chest pocket
        '<path d="M176 138 L214 138 L214 178 L195 184 L176 178 Z" fill="#000" fill-opacity=".04" stroke="#000" stroke-opacity=".14" stroke-width="1"/>' +
        '<path d="M178 141 L212 141 L212 176 L195 181 L178 176 Z" fill="none" stroke="' + c.stitch + '" stroke-width=".8" stroke-dasharray="2.2 1.8"/>' +
        '<path d="M32 102 C42 120 52 136 57 146 M268 102 C258 120 248 136 243 146" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="1"/>' +
        '<path d="M17 143 C29 151 41 156 52 158 M283 143 C271 151 259 156 248 158" fill="none" stroke="' + c.stitch + '" stroke-width=".9" stroke-dasharray="2.4 2"/>' +
        // collar
        '<g filter="url(#gSoft2)"><path d="' + collarL + '" transform="translate(1.5 4)" fill="#000" fill-opacity=".25"/>' +
        '<path d="' + mirror(collarL) + '" transform="translate(-1.5 4)" fill="#000" fill-opacity=".25"/></g>' +
        '<path d="' + collarL + '" fill="' + c.hex + '"/><path d="' + mirror(collarL) + '" fill="' + c.hex + '"/>' +
        '<path d="' + collarL + '" fill="url(#gShadeY)"/><path d="' + mirror(collarL) + '" fill="url(#gShadeY)"/>' +
        '<path d="M101 73 C108 89 120 104 131 114 M199 73 C192 89 180 104 169 114" fill="none" stroke="' + c.stitch + '" stroke-width=".8" stroke-dasharray="2.2 1.8"/>' +
        '<path d="' + collarL + '" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".8"/><path d="' + mirror(collarL) + '" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".8"/>'
    };
  };

  // Knit polo
  S.polo = function (c) {
    var body = 'M120 56 C130 66 170 66 180 56 L236 72 C250 76 258 86 262 98 L281 146 C271 154 259 158 247 161 L240 144 L241 376 L59 376 L60 144 L53 161 C41 158 29 154 19 146 L38 98 C42 86 50 76 64 72 Z';
    var collarL = 'M120 52 C132 49 144 53 150 64 L143 102 C133 98 115 91 103 82 C107 70 113 59 120 52 Z';
    var cuffR = 'M281 146 L247 161 L243 151.5 L277 137 Z';
    var btn = '';
    [86, 112, 138].forEach(function (y) {
      btn += '<circle cx="150" cy="' + y + '" r="3.4" fill="' + c.button + '" stroke="#000" stroke-opacity=".28" stroke-width=".7"/>';
    });
    return {
      behind:
        '<path d="M120 56 C130 48 170 48 180 56 C170 66 130 66 120 56 Z" fill="' + c.darker + '"/>' +
        '<path d="M116 55 C128 44 172 44 184 55 L180 58 C168 50 132 50 120 58 Z" fill="' + c.dark + '"/>',
      parts: [body],
      pattern: 'gKnit',
      folds:
        '<g filter="url(#gSoft)" fill="none" stroke-linecap="round">' +
          '<path d="M84 170 C92 240 84 300 94 356" stroke="#000" stroke-opacity=".13" stroke-width="12"/>' +
          '<path d="M216 170 C208 240 216 300 206 356" stroke="#000" stroke-opacity=".13" stroke-width="12"/>' +
          '<path d="M62 146 C84 166 104 172 124 168" stroke="#000" stroke-opacity=".1" stroke-width="8"/>' +
          '<path d="M238 146 C216 166 196 172 176 168" stroke="#000" stroke-opacity=".1" stroke-width="8"/>' +
          '<path d="M112 160 C118 230 108 300 116 356" stroke="#fff" stroke-opacity=".1" stroke-width="16"/>' +
          '<path d="M188 160 C182 230 192 300 184 356" stroke="#fff" stroke-opacity=".1" stroke-width="16"/>' +
        '</g>',
      details:
        // rib hem + cuffs
        '<rect x="59" y="354" width="182" height="22" fill="url(#gRib)"/>' +
        '<path d="M59 354 H241" stroke="#000" stroke-opacity=".14"/>' +
        '<path d="' + cuffR + '" fill="url(#gRib)"/><path d="' + mirror(cuffR) + '" fill="url(#gRib)"/>' +
        '<path d="M243 151.5 L277 137 M57 151.5 L23 137" stroke="#000" stroke-opacity=".16"/>' +
        '<path d="M38 98 C46 116 56 132 60 144 M262 98 C254 116 244 132 240 144" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="1"/>' +
        // placket
        '<path d="M142 64 L142 150 L158 150 L158 64" fill="#000" fill-opacity=".05" stroke="#000" stroke-opacity=".16" stroke-width=".9"/>' +
        btn +
        // collar
        '<g filter="url(#gSoft2)"><path d="' + collarL + '" transform="translate(1 4)" fill="#000" fill-opacity=".25"/>' +
        '<path d="' + mirror(collarL) + '" transform="translate(-1 4)" fill="#000" fill-opacity=".25"/></g>' +
        '<path d="' + collarL + '" fill="' + c.hex + '"/><path d="' + mirror(collarL) + '" fill="' + c.hex + '"/>' +
        '<path d="' + collarL + '" fill="url(#gRib)" opacity=".6"/><path d="' + mirror(collarL) + '" fill="url(#gRib)" opacity=".6"/>' +
        '<path d="M106 82 C118 90 132 96 143 99 M194 82 C182 90 168 96 157 99" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="2.2"/>' +
        '<path d="' + collarL + '" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".8"/><path d="' + mirror(collarL) + '" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".8"/>'
    };
  };

  // Denim overshirt (long sleeves)
  S.overshirt = function (c) {
    var body = 'M118 52 L150 98 L182 52 L240 70 C250 74 256 84 256 96 L254 376 L46 376 L44 96 C44 84 50 74 60 70 Z';
    var sleeveR = 'M240 70 C252 72 262 84 266 100 L284 330 L286 352 L252 356 L250 336 L244 150 C238 120 236 92 240 70 Z';
    var cuffR = 'M250.6 334 L284.4 330 L286 352 L252 356 Z';
    var collarL = 'M116 46 L150 98 L130 119 C116 105 100 87 93 70 C99 58 107 50 116 46 Z';
    var pocketL = 'M82 132 L126 132 L126 182 L104 190 L82 182 Z';
    var flapL = 'M80 124 L128 124 L128 142 L104 150 L80 142 Z';
    var btns = '';
    [124, 170, 216, 262, 308, 352].forEach(function (y) {
      btns += '<circle cx="150" cy="' + y + '" r="4.4" fill="url(#gBrass)" stroke="#000" stroke-opacity=".35" stroke-width=".6"/>';
    });
    var st = c.stitch;
    return {
      behind:
        '<path d="M118 52 C130 45 170 45 182 52 L150 98 Z" fill="' + c.darker + '"/>' +
        '<path d="M112 52 C126 38 174 38 188 52 L182 56 C168 46 132 46 118 56 Z" fill="' + c.dark + '"/>',
      parts: [body, sleeveR, mirror(sleeveR)],
      pattern: 'gTwill',
      folds:
        '<g filter="url(#gSoft)" fill="none" stroke-linecap="round">' +
          '<path d="M100 200 C106 260 98 320 104 376" stroke="#000" stroke-opacity=".12" stroke-width="12"/>' +
          '<path d="M200 200 C194 260 202 320 196 376" stroke="#000" stroke-opacity=".12" stroke-width="12"/>' +
          '<path d="M120 196 C126 260 118 320 124 374" stroke="#fff" stroke-opacity=".16" stroke-width="16"/>' +
          '<path d="M180 196 C174 260 182 320 176 374" stroke="#fff" stroke-opacity=".16" stroke-width="16"/>' +
          '<path d="M262 120 C270 200 272 260 278 320" stroke="#fff" stroke-opacity=".18" stroke-width="10"/>' +
          '<path d="M38 120 C30 200 28 260 22 320" stroke="#fff" stroke-opacity=".18" stroke-width="10"/>' +
          '<path d="M252 214 C262 220 272 220 280 214 M48 214 C38 220 28 220 20 214" stroke="#000" stroke-opacity=".16" stroke-width="5"/>' +
          '<path d="M252 254 C262 258 272 258 281 252 M48 254 C38 258 28 258 19 252" stroke="#000" stroke-opacity=".12" stroke-width="4"/>' +
        '</g>',
      details:
        // yoke
        '<path d="M46 108 C100 114 200 114 254 108" fill="none" stroke="#000" stroke-opacity=".18"/>' +
        '<path d="M46 112 C100 118 200 118 254 112" fill="none" stroke="' + st + '" stroke-width="1" stroke-dasharray="2.6 2"/>' +
        // pockets
        '<path d="' + pocketL + '" fill="#000" fill-opacity=".05" stroke="#000" stroke-opacity=".2"/>' +
        '<path d="' + mirror(pocketL) + '" fill="#000" fill-opacity=".05" stroke="#000" stroke-opacity=".2"/>' +
        '<path d="M85 135 L123 135 L123 180 L104 187 L85 180 Z" fill="none" stroke="' + st + '" stroke-width="1" stroke-dasharray="2.6 2"/>' +
        '<path d="' + mirror('M85 135 L123 135 L123 180 L104 187 L85 180 Z') + '" fill="none" stroke="' + st + '" stroke-width="1" stroke-dasharray="2.6 2"/>' +
        '<g filter="url(#gSoft2)"><path d="' + flapL + '" transform="translate(0 3)" fill="#000" fill-opacity=".3"/><path d="' + mirror(flapL) + '" transform="translate(0 3)" fill="#000" fill-opacity=".3"/></g>' +
        '<path d="' + flapL + '" fill="' + c.hex + '"/><path d="' + mirror(flapL) + '" fill="' + c.hex + '"/>' +
        '<path d="' + flapL + '" fill="url(#gTwill)"/><path d="' + mirror(flapL) + '" fill="url(#gTwill)"/>' +
        '<path d="M83 127 L125 127 L125 140 L104 147 L83 140 Z" fill="none" stroke="' + st + '" stroke-width="1" stroke-dasharray="2.6 2"/>' +
        '<path d="' + mirror('M83 127 L125 127 L125 140 L104 147 L83 140 Z') + '" fill="none" stroke="' + st + '" stroke-width="1" stroke-dasharray="2.6 2"/>' +
        '<circle cx="104" cy="140" r="3.4" fill="url(#gBrass)"/><circle cx="196" cy="140" r="3.4" fill="url(#gBrass)"/>' +
        // placket
        '<path d="M143 98 V376 M157 98 V376" stroke="' + st + '" stroke-width="1" stroke-dasharray="2.6 2"/>' +
        '<path d="M157 100 V376" stroke="#000" stroke-opacity=".2" stroke-width="1.2"/>' +
        btns +
        // hem stitch
        '<path d="M47 368 H253" stroke="' + st + '" stroke-width="1" stroke-dasharray="2.6 2"/>' +
        // cuffs
        '<path d="' + cuffR + '" fill="#000" fill-opacity=".08"/><path d="' + mirror(cuffR) + '" fill="#000" fill-opacity=".08"/>' +
        '<path d="M250.6 334 L284.4 330 M49.4 334 L15.6 330" stroke="#000" stroke-opacity=".2"/>' +
        '<path d="M251 339 L284.8 335 M49 339 L15.2 335" stroke="' + st + '" stroke-width="1" stroke-dasharray="2.6 2"/>' +
        '<circle cx="276" cy="344" r="3" fill="url(#gBrass)"/><circle cx="24" cy="344" r="3" fill="url(#gBrass)"/>' +
        // collar
        '<g filter="url(#gSoft2)"><path d="' + collarL + '" transform="translate(1.5 4)" fill="#000" fill-opacity=".3"/>' +
        '<path d="' + mirror(collarL) + '" transform="translate(-1.5 4)" fill="#000" fill-opacity=".3"/></g>' +
        '<path d="' + collarL + '" fill="' + c.hex + '"/><path d="' + mirror(collarL) + '" fill="' + c.hex + '"/>' +
        '<path d="' + collarL + '" fill="url(#gTwill)"/><path d="' + mirror(collarL) + '" fill="url(#gTwill)"/>' +
        '<path d="' + collarL + '" fill="url(#gShadeY)"/><path d="' + mirror(collarL) + '" fill="url(#gShadeY)"/>' +
        '<path d="M96 71 C103 87 117 103 130 115 M204 71 C197 87 183 103 170 115" fill="none" stroke="' + st + '" stroke-width="1" stroke-dasharray="2.6 2"/>' +
        '<path d="' + collarL + '" fill="none" stroke="#000" stroke-opacity=".2" stroke-width=".8"/><path d="' + mirror(collarL) + '" fill="none" stroke="#000" stroke-opacity=".2" stroke-width=".8"/>'
    };
  };

  // Fleece hoodie (long sleeves + hood)
  S.hoodie = function (c) {
    var body = 'M116 60 C126 76 174 76 184 60 L240 74 C250 78 256 88 256 100 L254 374 L46 374 L44 100 C44 88 50 78 60 74 Z';
    var sleeveR = 'M240 74 C254 78 262 90 266 104 L281 320 L283 354 L254 357 L252 322 L244 152 C238 122 236 96 240 74 Z';
    var cuffR = 'M252 322 L281 319 L283 354 L254 357 Z';
    var rollL = 'M104 62 C106 86 122 104 150 116 L150 101 C136 91 128 77 128 58 C119 56 110 58 104 62 Z';
    var cord = c.lum > 0.5 ? shade(c.hex, -0.25) : shade(c.hex, 0.22);
    return {
      behind:
        '<path d="M102 74 C96 26 204 26 198 74 Z" fill="' + c.dark + '"/>' +
        '<path d="M102 74 C96 26 204 26 198 74 Z" fill="url(#gShadeX)"/>' +
        '<path d="M108 66 C110 40 190 40 192 66" fill="none" stroke="#000" stroke-opacity=".15" stroke-width="1"/>',
      parts: [body, sleeveR, mirror(sleeveR)],
      folds:
        '<g filter="url(#gSoft)" fill="none" stroke-linecap="round">' +
          '<path d="M96 160 C102 220 94 280 100 350" stroke="#000" stroke-opacity=".12" stroke-width="12"/>' +
          '<path d="M204 160 C198 220 206 280 200 350" stroke="#000" stroke-opacity=".12" stroke-width="12"/>' +
          '<path d="M122 150 C128 210 120 260 126 340" stroke="#fff" stroke-opacity=".1" stroke-width="16"/>' +
          '<path d="M178 150 C172 210 180 260 174 340" stroke="#fff" stroke-opacity=".1" stroke-width="16"/>' +
          '<path d="M252 200 C262 206 272 206 280 200 M48 200 C38 206 28 206 20 200" stroke="#000" stroke-opacity=".16" stroke-width="6"/>' +
          '<path d="M253 250 C262 256 272 256 281 250 M47 250 C38 256 28 256 19 250" stroke="#000" stroke-opacity=".14" stroke-width="6"/>' +
          '<path d="M253 290 C262 296 272 294 281 288 M47 290 C38 296 28 294 19 288" stroke="#000" stroke-opacity=".12" stroke-width="5"/>' +
          '<path d="M262 120 C268 180 272 240 276 300 M38 120 C32 180 28 240 24 300" stroke="#fff" stroke-opacity=".1" stroke-width="9"/>' +
        '</g>',
      details:
        // rib hem & cuffs
        '<rect x="45" y="348" width="210" height="26" fill="url(#gRib)"/>' +
        '<path d="M45 348 H255" stroke="#000" stroke-opacity=".16"/>' +
        '<path d="' + cuffR + '" fill="url(#gRib)"/><path d="' + mirror(cuffR) + '" fill="url(#gRib)"/>' +
        '<path d="M252 322 L281 319 M48 322 L19 319" stroke="#000" stroke-opacity=".18"/>' +
        // kangaroo pocket
        '<path d="M92 250 L208 250 C214 272 222 302 228 334 L72 334 C78 302 86 272 92 250 Z" fill="#000" fill-opacity=".05" stroke="#000" stroke-opacity=".18"/>' +
        '<path d="M94 254 L206 254" stroke="' + c.stitch + '" stroke-dasharray="2.4 2"/>' +
        '<g filter="url(#gSoft2)"><path d="M92 252 C86 274 78 304 74 332" stroke="#000" stroke-opacity=".4" stroke-width="3" fill="none"/>' +
        '<path d="M208 252 C214 274 222 304 226 332" stroke="#000" stroke-opacity=".4" stroke-width="3" fill="none"/></g>' +
        // hood interior + rolls
        '<path d="M128 58 C136 51 164 51 172 58 C172 77 164 91 150 101 C136 91 128 77 128 58 Z" fill="' + c.darker + '"/>' +
        '<g filter="url(#gSoft2)"><path d="' + rollL + '" transform="translate(2 4)" fill="#000" fill-opacity=".3"/><path d="' + mirror(rollL) + '" transform="translate(-2 4)" fill="#000" fill-opacity=".3"/></g>' +
        '<path d="' + rollL + '" fill="' + c.hex + '"/><path d="' + mirror(rollL) + '" fill="' + c.hex + '"/>' +
        '<path d="' + rollL + '" fill="url(#gShadeX)"/><path d="' + mirror(rollL) + '" fill="url(#gShadeX)"/>' +
        '<path d="M108 66 C111 86 126 102 148 112 M192 66 C189 86 174 102 152 112" fill="none" stroke="' + c.stitch + '" stroke-dasharray="2.4 2"/>' +
        '<path d="' + rollL + '" fill="none" stroke="#000" stroke-opacity=".16" stroke-width=".8"/><path d="' + mirror(rollL) + '" fill="none" stroke="#000" stroke-opacity=".16" stroke-width=".8"/>' +
        // drawcords
        '<circle cx="138" cy="106" r="2.6" fill="url(#gMetal)"/><circle cx="162" cy="106" r="2.6" fill="url(#gMetal)"/>' +
        '<path d="M138 106 C136 130 141 152 137 182" fill="none" stroke="' + cord + '" stroke-width="3.6" stroke-linecap="round"/>' +
        '<path d="M162 106 C164 132 159 156 163 190" fill="none" stroke="' + cord + '" stroke-width="3.6" stroke-linecap="round"/>' +
        '<rect x="134.8" y="180" width="4.6" height="10" rx="1.4" fill="url(#gMetal)"/><rect x="160.8" y="188" width="4.6" height="10" rx="1.4" fill="url(#gMetal)"/>' +
        // armhole seams
        '<path d="M240 74 C236 96 238 122 244 152 M60 74 C64 96 62 122 56 152" fill="none" stroke="#000" stroke-opacity=".14"/>'
    };
  };

  /* ---------- public render ---------- */
  function render(type, hex, opts) {
    ensureDefs();
    opts = opts || {};
    var id = 'gm' + (++uid);
    var lum = luminance(hex);
    var c = {
      hex: hex,
      lum: lum,
      dark: shade(hex, -0.3),
      darker: shade(hex, -0.5),
      button: lum > 0.55 ? shade(hex, 0.45) : shade(hex, 0.6),
      stitch: opts.stitch || (lum > 0.55 ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.2)')
    };
    var shape = (S[type] || S.tee)(c);
    var clip = shape.parts.map(function (p) { return '<path d="' + p + '"/>'; }).join('');
    var parts = shape.parts.map(function (p) {
      return '<path d="' + p + '" fill="' + hex + '"/>' +
             '<path d="' + p + '" fill="url(#gShadeX)"/>' +
             '<path d="' + p + '" fill="url(#gShadeY)"/>' +
             '<path d="' + p + '" fill="none" stroke="#000" stroke-opacity=".13" stroke-width="1"/>';
    }).join('');
    var noiseOpacity = type === 'hoodie' ? 0.32 : 0.2;

    return '<svg class="garment-svg" viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<defs><clipPath id="' + id + '">' + clip + '</clipPath></defs>' +
      (shape.behind || '') +
      HANGER_BACK +
      parts +
      '<g clip-path="url(#' + id + ')">' +
        (shape.pattern ? '<rect width="300" height="400" fill="url(#' + shape.pattern + ')"/>' : '') +
        shape.folds +
        '<rect width="300" height="400" filter="url(#gNoise)" opacity="' + noiseOpacity + '"/>' +
      '</g>' +
      shape.details +
      HOOK +
    '</svg>';
  }

  // Sleek brushed-steel boutique clip-hanger SVG that grips the top edge of the studio card
  // Hook tip sits at exact (54%, 16/76) of the top hanger bar so it latches directly onto the 360° steel rail
  var CLIP_HANGER_SVG =
    '<svg class="clip-hanger-svg" viewBox="0 0 300 76" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      // Top silver hook wrapping over the circular rail
      '<path d="M150 48 L150 26 C150 8 173 6 173 21 C173 29 168 33 162 32" fill="none" stroke="url(#gMetal)" stroke-width="3.8" stroke-linecap="round"/>' +
      // Center stem collar
      '<rect x="145" y="42" width="10" height="10" rx="2.5" fill="url(#gMetal)" stroke="#000" stroke-opacity=".22" stroke-width=".6"/>' +
      // Horizontal boutique clamp bar
      '<rect x="44" y="51" width="212" height="7" rx="3.5" fill="url(#gMetal)" stroke="#000" stroke-opacity=".2" stroke-width=".6"/>' +
      '<line x1="48" y1="53" x2="252" y2="53" stroke="#fff" stroke-opacity=".75" stroke-width="1.2" stroke-linecap="round"/>' +
      // Twin brushed-steel garment clips gripping the top edge of the studio card
      '<g>' +
        '<rect x="64" y="56" width="18" height="19" rx="3" fill="url(#gMetal)" stroke="#000" stroke-opacity=".24" stroke-width=".8"/>' +
        '<rect x="67" y="69" width="12" height="5" rx="1.5" fill="#232325" fill-opacity=".85"/>' +
        '<line x1="68" y1="60" x2="78" y2="60" stroke="#fff" stroke-opacity=".6" stroke-width="1"/>' +
      '</g>' +
      '<g>' +
        '<rect x="218" y="56" width="18" height="19" rx="3" fill="url(#gMetal)" stroke="#000" stroke-opacity=".24" stroke-width=".8"/>' +
        '<rect x="221" y="69" width="12" height="5" rx="1.5" fill="#232325" fill-opacity=".85"/>' +
        '<line x1="222" y1="60" x2="232" y2="60" stroke="#fff" stroke-opacity=".6" stroke-width="1"/>' +
      '</g>' +
    '</svg>';

  function renderProduct(product, colorObj, opts) {
    ensureDefs();
    opts = opts || {};
    var col = colorObj || product.colors[0];
    var img = (col && col.image) || product.image;
    if (img) {
      var alt = (product.name + ' - ' + col.name).replace(/"/g, '&quot;');
      if (opts.plain) {
        return '<img class="garment-plain-img" src="' + img + '" alt="' + alt + '" draggable="false">';
      }
      return '<div class="studio-hang">' +
        CLIP_HANGER_SVG +
        '<div class="studio-card">' +
          '<img class="studio-photo" src="' + img + '" alt="' + alt + '" draggable="false">' +
        '</div>' +
      '</div>';
    }
    return render(product.type, col.hex, { stitch: product.stitch });
  }

  window.Garment = { render: render, renderProduct: renderProduct, shade: shade, luminance: luminance };
})();
