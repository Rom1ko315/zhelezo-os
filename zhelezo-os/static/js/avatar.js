// Сервер-тян в SVG. Выражение лица переключается data-атрибутами.
// Рисунок — персонаж Rom1ko315, AGPL на него не распространяется: условия в CHARACTER.md в корне репозитория.
const INK = '#2b2140';

export function avatarSVG(cls = '') {
  return `<svg class="av-svg ${cls}" viewBox="0 0 240 240" data-eyes="open" data-mouth="smile" aria-hidden="true">
  <rect width="240" height="240" fill="#ffe3ef"/>
  <path d="M52 100 C10 120 14 200 40 228 C58 200 58 150 74 118Z" fill="#7bb8ff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M188 100 C230 120 226 200 200 228 C182 200 182 150 166 118Z" fill="#7bb8ff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
  <rect x="104" y="170" width="32" height="34" fill="#ffe0cf" stroke="${INK}" stroke-width="5"/>
  <path d="M50 240 C56 196 90 190 120 196 C150 190 184 196 190 240Z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M104 196 L120 214 L136 196" fill="#ff7aa8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <g data-o="scarf"><path d="M84 176 Q120 196 156 176 L162 194 Q120 216 78 194 Z" fill="#e8445a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M100 186 L104 202 M120 190 L120 206 M140 186 L136 202" stroke="#fff" stroke-width="4" opacity=".8"/>
    <path d="M138 196 L152 236 L134 238 L126 202 Z" fill="#e8445a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></g>
  <g data-o="choker"><rect x="103" y="177" width="34" height="11" fill="#2f6fd6" stroke="${INK}" stroke-width="4"/><path d="M108 181 L132 181" stroke="#fff" stroke-width="2" opacity=".55"/></g>
  <ellipse cx="120" cy="116" rx="64" ry="62" fill="#ffe9dc" stroke="${INK}" stroke-width="5"/>
  <path d="M54 112 C50 50 96 34 124 40 C166 36 194 66 186 112 C176 84 160 70 142 66 C120 84 84 88 54 112Z" fill="#7bb8ff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
  <g data-o="ears"><path d="M62 70 L56 18 L98 46 Z" fill="#7bb8ff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M67 60 L64 32 L86 47 Z" fill="#ffb7d5"/>
    <path d="M178 70 L184 18 L142 46 Z" fill="#7bb8ff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M173 60 L176 32 L154 47 Z" fill="#ffb7d5"/></g>
  <path class="av-band" d="M46 118 C36 40 204 40 194 118" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>
  <rect class="av-cup" x="32" y="102" width="26" height="44" rx="10" fill="#ff7aa8" stroke="${INK}" stroke-width="5"/>
  <rect class="av-cup" x="182" y="102" width="26" height="44" rx="10" fill="#ff7aa8" stroke="${INK}" stroke-width="5"/>
  <circle class="av-led" cx="45" cy="112" r="4" fill="#6cf08a"/>
  <g data-o="bow"><path d="M170 62 L150 48 L152 78 Z M170 62 L190 48 L188 78 Z" fill="#ff7aa8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><circle cx="170" cy="62" r="7" fill="#ff4f8b" stroke="${INK}" stroke-width="4"/></g>
  <g data-o="crown"><path d="M86 50 L92 14 L108 34 L120 8 L132 34 L148 14 L154 50 Z" fill="#ffe066" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="120" cy="38" r="5" fill="#e8445a" stroke="${INK}" stroke-width="2"/><circle cx="100" cy="42" r="4" fill="#7bb8ff" stroke="${INK}" stroke-width="2"/><circle cx="140" cy="42" r="4" fill="#6cdc8c" stroke="${INK}" stroke-width="2"/></g>
  <g data-o="hat"><path d="M66 66 Q96 6 168 26 Q186 34 178 64 Z" fill="#e8445a" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M58 62 Q120 44 184 60 L186 78 Q120 62 56 80 Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><circle cx="174" cy="26" r="11" fill="#fff" stroke="${INK}" stroke-width="4"/></g>
  <g data-o="toque"><path d="M74 62 Q54 18 92 22 Q104 2 124 14 Q146 0 158 24 Q192 20 170 62 Z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M92 24 Q98 34 94 44 M124 16 Q122 30 124 42 M156 26 Q150 34 152 44" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".35"/>
    <path d="M70 58 Q120 44 172 58 L170 78 Q120 62 72 78 Z" fill="#f1ecff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></g>
  <g data-o="cap"><path d="M58 74 Q62 18 122 20 Q182 18 186 72 Q122 52 58 74 Z" fill="#3d6aa8" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M150 60 Q200 56 222 84 Q190 82 154 80 Z" fill="#274c82" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="122" cy="21" r="5" fill="#274c82" stroke="${INK}" stroke-width="3"/>
    <text x="112" y="50" font-size="17" font-weight="800" fill="#fff" text-anchor="middle" font-family="Rubik,sans-serif">РР</text></g>
  <g data-o="resistor" transform="rotate(24 172 92)"><path d="M148 92 L196 92" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <rect x="157" y="84" width="30" height="16" rx="6" fill="#e8d9a0" stroke="${INK}" stroke-width="3.5"/>
    <path d="M165 85.5 L165 98.5" stroke="#f0b400" stroke-width="3.2"/><path d="M172 85.5 L172 98.5" stroke="#7a4fd0" stroke-width="3.2"/><path d="M179 85.5 L179 98.5" stroke="#e8445a" stroke-width="3.2"/></g>
  <g data-o="garland"><path d="M40 104 C38 44 202 44 200 104" fill="none" stroke="${INK}" stroke-width="2.5"/>
    <circle class="av-bulb" cx="44" cy="84" r="6.5" fill="#ff5a7a" stroke="${INK}" stroke-width="2.5"/><circle class="av-bulb" cx="58" cy="64" r="6.5" fill="#ffd84a" stroke="${INK}" stroke-width="2.5"/>
    <circle class="av-bulb" cx="80" cy="52" r="6.5" fill="#5ad8ff" stroke="${INK}" stroke-width="2.5"/><circle class="av-bulb" cx="106" cy="46" r="6.5" fill="#7dff9a" stroke="${INK}" stroke-width="2.5"/>
    <circle class="av-bulb" cx="134" cy="46" r="6.5" fill="#ff5a7a" stroke="${INK}" stroke-width="2.5"/><circle class="av-bulb" cx="160" cy="52" r="6.5" fill="#ffd84a" stroke="${INK}" stroke-width="2.5"/>
    <circle class="av-bulb" cx="182" cy="64" r="6.5" fill="#5ad8ff" stroke="${INK}" stroke-width="2.5"/><circle class="av-bulb" cx="196" cy="84" r="6.5" fill="#7dff9a" stroke="${INK}" stroke-width="2.5"/></g>
  <g data-o="boltpin"><path d="M66 92 L98 72" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M66 92 L98 72" stroke="#e7c76a" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M56 86 L62 75 L75 75 L81 86 L75 97 L62 97 Z" fill="#ffd76a" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M63 86 L74 86" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><circle cx="64" cy="80" r="2" fill="#fff" opacity=".85"/></g>

  <g data-e="open" class="av-blink">
    <ellipse cx="94" cy="118" rx="15" ry="20" fill="#fff" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="146" cy="118" rx="15" ry="20" fill="#fff" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="96" cy="122" rx="10" ry="14" fill="#5a3ea8"/><ellipse cx="144" cy="122" rx="10" ry="14" fill="#5a3ea8"/>
    <circle cx="92" cy="115" r="5" fill="#fff"/><circle cx="140" cy="115" r="5" fill="#fff"/>
    <circle cx="99" cy="128" r="2.5" fill="#fff"/><circle cx="147" cy="128" r="2.5" fill="#fff"/>
  </g>
  <g data-e="tired">
    <ellipse cx="94" cy="124" rx="15" ry="11" fill="#fff" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="146" cy="124" rx="15" ry="11" fill="#fff" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="96" cy="127" rx="9" ry="7" fill="#5a3ea8"/><ellipse cx="144" cy="127" rx="9" ry="7" fill="#5a3ea8"/>
    <path d="M77 116 L111 118 M129 118 L163 116" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
  </g>
  <g data-e="closed" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round">
    <path d="M80 120 Q94 132 108 120"/><path d="M132 120 Q146 132 160 120"/>
  </g>
  <g data-e="happy" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M80 126 Q94 104 108 126"/><path d="M132 126 Q146 104 160 126"/>
  </g>
  <g data-e="dizzy" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round">
    <path d="M84 108 L104 128 M104 108 L84 128"/><path d="M136 108 L156 128 M156 108 L136 128"/>
  </g>

  <g data-o="glasses" fill="rgba(255,255,255,.18)" stroke="${INK}" stroke-width="4"><circle cx="94" cy="120" r="21"/><circle cx="146" cy="120" r="21"/><path d="M115 118 Q120 113 125 118" fill="none"/></g>
  <g data-o="shades"><rect x="70" y="104" width="46" height="28" rx="10" fill="#2b2140"/><rect x="124" y="104" width="46" height="28" rx="10" fill="#2b2140"/><path d="M116 112 L124 112" stroke="#2b2140" stroke-width="5"/>
    <path d="M78 110 L90 110 M132 110 L144 110" stroke="#fff" stroke-width="3" opacity=".7"/></g>
  <ellipse class="av-blush" cx="76" cy="146" rx="10" ry="5" fill="#ff9ab8" opacity=".7"/>
  <ellipse class="av-blush" cx="164" cy="146" rx="10" ry="5" fill="#ff9ab8" opacity=".7"/>

  <path data-m="smile" d="M110 152 Q120 162 130 152" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
  <path data-m="open" d="M108 150 Q120 170 132 150 Q120 156 108 150Z" fill="#c2185b" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path data-m="flat" d="M111 156 L129 156" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
  <path data-m="wavy" d="M104 156 q4 -5 8 0 t8 0 t8 0 t8 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
  <ellipse data-m="o" cx="120" cy="156" rx="5" ry="6" fill="#c2185b" stroke="${INK}" stroke-width="3"/>
  <path data-m="sad" d="M110 161 Q120 150 130 161" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
  <path data-m="cat" d="M106 152 q7 9 14 0 q7 9 14 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>

  <path class="av-sweat" d="M178 78 q10 14 0 21 q-10 -7 0 -21z" fill="#9fd8ff" stroke="${INK}" stroke-width="3"/>
</svg>`;
}

export function setFace(svg, { eyes = 'open', mouth = 'smile', sweat = false, blush = '' } = {}) {
  if (!svg) return;
  svg.dataset.eyes = eyes;
  svg.dataset.mouth = mouth;
  svg.toggleAttribute('data-sweat', !!sweat);
  svg.dataset.blush = blush;
}

// наряды: список через пробел, например «ears glasses scarf»
export function setOutfit(svg, list = []) { if (svg) svg.dataset.outfit = list.join(' '); }

export function avatarEl(cls = '') {
  const d = document.createElement('div');
  d.innerHTML = avatarSVG(cls);
  return d.firstElementChild;
}
