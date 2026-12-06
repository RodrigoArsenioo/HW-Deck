// the looks: the themes to start from, a look cleaned up as it loads, and the colours worked out from it
// the look, in Settings: a theme to start from, then all of it yours: the background (a base colour and
// a fade on any edge or corner: its colour, size, strength), the cells (fill, opacity, outline, corners) and where
// colour goes (Mono: greys only, Accent: one colour on what you pick, Spectrum: each category a colour, its part's or
// yours, from a palette; Match makes that palette from the background's fades, so it always fits). Warnings stay
// yellow and red. The page sets the tokens from the look (--bg, --tile, --pop, ...); deck.css only reads them
const THEMES = { tint: ['none', 'accent', 'spectrum'], corners: ['sharp', 'normal', 'round'] };
const ACC0 = '#ffffff', ACC_OLD = { classic: '#7fa6e8', oled: '#9cb0f4' }, isHex = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const FADE_AT = { tl: [0, 0, 'Top left'], t: [50, 0, 'Top'], tr: [100, 0, 'Top right'], r: [100, 50, 'Right'], br: [100, 100, 'Bottom right'], b: [50, 100, 'Bottom'], bl: [0, 100, 'Bottom left'], l: [0, 50, 'Left'] };
// the themes to start from: ten families, each theme with its own palette (t_<id> in PALETTES; Classic keeps Muted).
// fam: its family. Classic is Standard's greys exactly; Classic and OLED have white accents
const THEME_PRESETS = {
  classic: { name: 'Classic', fam: 'Greys', base: '#0d0d0d', fades: [], cell: '#151515', op: 100, line: true, corners: 'normal', tint: 'none', acc: ACC0, pal: 'muted' },
  oled: { name: 'OLED', fam: 'Greys', base: '#000000', fades: [], cell: '#000000', op: 0, line: true, corners: 'normal', tint: 'none', acc: '#ffffff', pal: 't_oled' },
  carbon: { name: 'Carbon', fam: 'Greys', base: '#050505', fades: [], cell: '#0e0e0e', op: 100, line: true, corners: 'sharp', tint: 'accent', acc: '#d8d8d8', pal: 't_carbon' },
  soft: { name: 'Soft', fam: 'Greys', base: '#080808', fades: [], cell: '#151515', op: 100, line: false, corners: 'round', tint: 'none', acc: '#c4a8b8', pal: 't_soft' },
  steel: { name: 'Steel', fam: 'Greys', base: '#0d1013', fades: [], cell: '#10151a', op: 100, line: true, corners: 'sharp', tint: 'accent', acc: '#8aa4be', pal: 't_steel' },
  smoke: { name: 'Smoke', fam: 'Greys', base: '#0b0b0c', fades: [{ at: 'b', c: '#9a9a9a', size: 100, a: 12 }, { at: 'tl', c: '#6a6a6a', size: 60, a: 10 }], cell: '#141415', op: 70, line: true, corners: 'round', tint: 'spectrum', acc: '#c6c6cc', pal: 't_smoke' },
  stone: { name: 'Stone', fam: 'Greys', base: '#100f0e', fades: [{ at: 'tl', c: '#6b625a', size: 80, a: 16 }], cell: '#161413', op: 100, line: true, corners: 'round', tint: 'none', acc: '#c2b6a8', pal: 't_stone' },
  graphite: { name: 'Graphite', fam: 'Greys', base: '#0e0f11', fades: [{ at: 't', c: '#5a6370', size: 90, a: 14 }], cell: '#131518', op: 100, line: true, corners: 'normal', tint: 'none', acc: '#9aa5b4', pal: 't_graphite' },
  chrome: { name: 'Chrome', fam: 'Greys', base: '#08090a', fades: [{ at: 't', c: '#e8ecf0', size: 100, a: 14 }, { at: 'b', c: '#e8ecf0', size: 60, a: 8 }], cell: '#121314', op: 55, line: true, corners: 'round', tint: 'accent', acc: '#c2d0e2', pal: 't_chrome' },
  halftone: { name: 'Halftone', fam: 'Greys', base: '#0e0e0e', fades: [{ at: 'tl', c: '#7a8a9c', size: 100, a: 16 }, { at: 'br', c: '#8a7a6a', size: 100, a: 16 }], cell: '#171717', op: 65, line: true, corners: 'normal', tint: 'spectrum', acc: '#a8b8cc', pal: 't_halftone' },
  leather: { name: 'Leather', fam: 'Browns', base: '#0d0705', fades: [{ at: 'tl', c: '#6a2e1a', size: 95, a: 38 }, { at: 'br', c: '#3a1810', size: 75, a: 34 }], cell: '#1b0f0b', op: 85, line: true, corners: 'sharp', tint: 'spectrum', acc: '#d86a7e', pal: 't_leather' },
  saddle: { name: 'Saddle', fam: 'Browns', base: '#0f0806', fades: [{ at: 'bl', c: '#8a4a28', size: 90, a: 32 }, { at: 'tr', c: '#4a2014', size: 80, a: 36 }], cell: '#1e110c', op: 55, line: true, corners: 'round', tint: 'spectrum', acc: '#f4a06a', pal: 't_saddle' },
  mocha: { name: 'Mocha', fam: 'Browns', base: '#120c0a', fades: [{ at: 'tr', c: '#7a4a3a', size: 80, a: 30 }], cell: '#1c1410', op: 80, line: true, corners: 'normal', tint: 'spectrum', acc: '#e8a684', pal: 't_mocha' },
  fireside: { name: 'Fireside', fam: 'Browns', base: '#0e0806', fades: [{ at: 'b', c: '#a04a20', size: 70, a: 30 }, { at: 'bl', c: '#5a2a14', size: 80, a: 26 }], cell: '#1c110c', op: 68, line: true, corners: 'round', tint: 'spectrum', acc: '#eaa580', pal: 't_fireside' },
  copper: { name: 'Copper', fam: 'Browns', base: '#0f0b09', fades: [{ at: 'tl', c: '#b0603a', size: 75, a: 26 }, { at: 'br', c: '#5a3a2a', size: 70, a: 26 }], cell: '#1d1612', op: 70, line: true, corners: 'normal', tint: 'spectrum', acc: '#f09a64', pal: 't_copper' },
  cognac: { name: 'Cognac', fam: 'Browns', base: '#0f0805', fades: [{ at: 't', c: '#a0581e', size: 90, a: 26 }, { at: 'b', c: '#3a1a0c', size: 80, a: 30 }], cell: '#1d120b', op: 65, line: true, corners: 'normal', tint: 'spectrum', acc: '#f6aa68', pal: 't_cognac' },
  espresso: { name: 'Espresso', fam: 'Browns', base: '#0f0a07', fades: [{ at: 'b', c: '#7a4424', size: 95, a: 40 }, { at: 'tl', c: '#4a2a18', size: 75, a: 34 }], cell: '#22170f', op: 70, line: true, corners: 'normal', tint: 'spectrum', acc: '#e2a468', pal: 't_espresso' },
  timber: { name: 'Timber', fam: 'Browns', base: '#0d0a07', fades: [{ at: 'l', c: '#5a3c22', size: 70, a: 34 }, { at: 'r', c: '#3e2a18', size: 70, a: 30 }], cell: '#1b150e', op: 82, line: true, corners: 'sharp', tint: 'accent', acc: '#d2a06a', pal: 't_timber' },
  latte: { name: 'Latte', fam: 'Browns', base: '#15110d', fades: [{ at: 't', c: '#c9a27a', size: 90, a: 16 }, { at: 'br', c: '#8a6a4a', size: 70, a: 20 }], cell: '#1a1510', op: 76, line: true, corners: 'round', tint: 'spectrum', acc: '#f0cfa4', pal: 't_latte' },
  sand: { name: 'Sand', fam: 'Browns', base: '#13110d', fades: [{ at: 't', c: '#b8a27a', size: 85, a: 16 }], cell: '#17140f', op: 85, line: true, corners: 'round', tint: 'spectrum', acc: '#d9c49a', pal: 't_sand' },
  garnet: { name: 'Garnet', fam: 'Reds and oranges', base: '#0e0408', fades: [{ at: 't', c: '#a01040', size: 90, a: 34 }], cell: '#1b0c10', op: 72, line: true, corners: 'normal', tint: 'spectrum', acc: '#f25a84', pal: 't_garnet' },
  ruby: { name: 'Ruby', fam: 'Reds and oranges', base: '#0b0406', fades: [{ at: 'tl', c: '#c01a3a', size: 75, a: 34 }, { at: 'br', c: '#7a0e22', size: 70, a: 26 }], cell: '#190b0e', op: 64, line: true, corners: 'round', tint: 'spectrum', acc: '#ff5c8a', pal: 't_ruby' },
  carmine: { name: 'Carmine', fam: 'Reds and oranges', base: '#0e0507', fades: [{ at: 'l', c: '#b8104a', size: 90, a: 34 }], cell: '#1c0b0e', op: 64, line: true, corners: 'normal', tint: 'spectrum', acc: '#ff80b4', pal: 't_carmine' },
  velvet: { name: 'Velvet', fam: 'Reds and oranges', base: '#0e0607', fades: [{ at: 'b', c: '#8a1a2a', size: 100, a: 36 }], cell: '#1b0f11', op: 70, line: true, corners: 'normal', tint: 'spectrum', acc: '#ff6a98', pal: 't_velvet' },
  coral: { name: 'Coral', fam: 'Reds and oranges', base: '#110807', fades: [{ at: 'bl', c: '#e0604a', size: 85, a: 38 }, { at: 'tr', c: '#b04a3a', size: 60, a: 24 }], cell: '#1f1210', op: 62, line: true, corners: 'round', tint: 'spectrum', acc: '#ff8a70', pal: 't_coral' },
  lava: { name: 'Lava', fam: 'Reds and oranges', base: '#0a0505', fades: [{ at: 'b', c: '#ff3a10', size: 100, a: 34 }, { at: 'tl', c: '#8a1a0a', size: 60, a: 26 }], cell: '#1a0e0b', op: 55, line: true, corners: 'sharp', tint: 'spectrum', acc: '#ff7a20', pal: 't_lava' },
  ember: { name: 'Ember', fam: 'Reds and oranges', base: '#0d0807', fades: [{ at: 'b', c: '#c4351c', size: 100, a: 36 }], cell: '#1c1210', op: 60, line: true, corners: 'normal', tint: 'spectrum', acc: '#ff6a3d', pal: 't_ember' },
  rust: { name: 'Rust', fam: 'Reds and oranges', base: '#100907', fades: [{ at: 'r', c: '#9a3a1a', size: 80, a: 30 }], cell: '#1d1310', op: 70, line: true, corners: 'sharp', tint: 'spectrum', acc: '#ff7f3a', pal: 't_rust' },
  martian: { name: 'Martian', fam: 'Reds and oranges', base: '#0f0806', fades: [{ at: 'tr', c: '#c0502a', size: 90, a: 34 }], cell: '#1e130f', op: 68, line: true, corners: 'round', tint: 'spectrum', acc: '#ffa070', pal: 't_martian' },
  saffron: { name: 'Saffron', fam: 'Golds and yellows', base: '#120a04', fades: [{ at: 'br', c: '#e0801a', size: 80, a: 30 }, { at: 'tl', c: '#b08a20', size: 70, a: 22 }], cell: '#211508', op: 66, line: true, corners: 'normal', tint: 'spectrum', acc: '#ff9f40', pal: 't_saffron' },
  caramel: { name: 'Caramel', fam: 'Golds and yellows', base: '#120d07', fades: [{ at: 'bl', c: '#c07a2a', size: 85, a: 28 }], cell: '#1f170d', op: 70, line: true, corners: 'normal', tint: 'spectrum', acc: '#f8a040', pal: 't_caramel' },
  honeycomb: { name: 'Honeycomb', fam: 'Golds and yellows', base: '#110c05', fades: [{ at: 'b', c: '#d89020', size: 95, a: 30 }, { at: 'tl', c: '#8a5a10', size: 60, a: 20 }], cell: '#20170a', op: 68, line: true, corners: 'round', tint: 'spectrum', acc: '#f5a742', pal: 't_honeycomb' },
  sunflower: { name: 'Sunflower', fam: 'Golds and yellows', base: '#100c03', fades: [{ at: 't', c: '#f0b020', size: 90, a: 24 }, { at: 'b', c: '#6a4a10', size: 80, a: 24 }], cell: '#1e1807', op: 70, line: true, corners: 'round', tint: 'spectrum', acc: '#f0a020', pal: 't_sunflower' },
  midas: { name: 'Midas', fam: 'Golds and yellows', base: '#0d0a04', fades: [{ at: 't', c: '#e8b830', size: 100, a: 26 }, { at: 'bl', c: '#c88a20', size: 80, a: 22 }, { at: 'br', c: '#c88a20', size: 80, a: 22 }], cell: '#1c1607', op: 80, line: true, corners: 'normal', tint: 'spectrum', acc: '#f0a828', pal: 't_midas' },
  brushedgold: { name: 'Brushed Gold', fam: 'Golds and yellows', base: '#120e05', fades: [{ at: 'l', c: '#d0a038', size: 100, a: 24 }, { at: 'r', c: '#d0a038', size: 100, a: 24 }], cell: '#1c1505', op: 86, line: true, corners: 'sharp', tint: 'accent', acc: '#e8a030', pal: 't_brushedgold' },
  gilded: { name: 'Gilded', fam: 'Golds and yellows', base: '#0d0b06', fades: [{ at: 'tr', c: '#c8a030', size: 80, a: 24 }], cell: '#1a170e', op: 80, line: true, corners: 'sharp', tint: 'spectrum', acc: '#e3ae51', pal: 't_gilded' },
  goldleaf: { name: 'Gold Leaf', fam: 'Golds and yellows', base: '#0b0a06', fades: [{ at: 'tl', c: '#d0a838', size: 70, a: 30 }, { at: 'br', c: '#a07820', size: 70, a: 24 }], cell: '#18160d', op: 82, line: true, corners: 'sharp', tint: 'spectrum', acc: '#f4b048', pal: 't_goldleaf' },
  citrine: { name: 'Citrine', fam: 'Golds and yellows', base: '#0f0c02', fades: [{ at: 'tl', c: '#f0c020', size: 75, a: 28 }, { at: 'br', c: '#f09010', size: 70, a: 22 }], cell: '#1d1806', op: 72, line: true, corners: 'normal', tint: 'spectrum', acc: '#f5a000', pal: 't_citrine' },
  moss: { name: 'Moss', fam: 'Greens', base: '#0c0d08', fades: [{ at: 'tl', c: '#6a7a2a', size: 85, a: 28 }], cell: '#14170f', op: 75, line: true, corners: 'round', tint: 'spectrum', acc: '#a8c060', pal: 't_moss' },
  nettle: { name: 'Nettle', fam: 'Greens', base: '#060906', fades: [{ at: 'tl', c: '#4a8a2a', size: 80, a: 24 }], cell: '#10160e', op: 82, line: true, corners: 'sharp', tint: 'spectrum', acc: '#7ad030', pal: 't_nettle' },
  grove: { name: 'Grove', fam: 'Greens', base: '#050906', fades: [{ at: 'bl', c: '#2a7a36', size: 90, a: 32 }, { at: 'br', c: '#2a7a36', size: 90, a: 32 }], cell: '#0d170e', op: 42, line: true, corners: 'sharp', tint: 'spectrum', acc: '#62c46a', pal: 't_grove' },
  sage: { name: 'Sage', fam: 'Greens', base: '#0a100b', fades: [{ at: 'b', c: '#6a9a72', size: 90, a: 20 }], cell: '#0e1610', op: 85, line: true, corners: 'round', tint: 'spectrum', acc: '#78e47f', pal: 't_sage' },
  clover: { name: 'Clover', fam: 'Greens', base: '#060c07', fades: [{ at: 'l', c: '#45a63a', size: 70, a: 26 }, { at: 'r', c: '#45a63a', size: 70, a: 26 }], cell: '#101a12', op: 66, line: true, corners: 'round', tint: 'spectrum', acc: '#2fe472', pal: 't_clover' },
  matrix: { name: 'Matrix', fam: 'Greens', base: '#000000', fades: [{ at: 't', c: '#00a040', size: 90, a: 22 }], cell: '#000000', op: 0, line: true, corners: 'sharp', tint: 'spectrum', acc: '#2aff6a', pal: 't_matrix' },
  pinewood: { name: 'Pinewood', fam: 'Greens', base: '#040a07', fades: [{ at: 't', c: '#1d5a36', size: 100, a: 38 }, { at: 'bl', c: '#0e3a24', size: 60, a: 20 }], cell: '#0b1a11', op: 80, line: true, corners: 'sharp', tint: 'spectrum', acc: '#10b870', pal: 't_pinewood' },
  evergreen: { name: 'Evergreen', fam: 'Greens', base: '#070d09', fades: [{ at: 'b', c: '#1f7a4a', size: 95, a: 32 }, { at: 'tl', c: '#2a5a3a', size: 70, a: 24 }], cell: '#111a14', op: 70, line: true, corners: 'normal', tint: 'spectrum', acc: '#4fd08a', pal: 't_evergreen' },
  malachite: { name: 'Malachite', fam: 'Greens', base: '#040a07', fades: [{ at: 'tl', c: '#0e8a5a', size: 60, a: 24 }, { at: 'r', c: '#1aa070', size: 55, a: 20 }, { at: 'bl', c: '#0a6a48', size: 60, a: 24 }], cell: '#0b1712', op: 45, line: true, corners: 'normal', tint: 'spectrum', acc: '#1ceca7', pal: 't_malachite' },
  ivy: { name: 'Ivy', fam: 'Greens', base: '#050a07', fades: [{ at: 'tr', c: '#167a5c', size: 95, a: 30 }, { at: 'bl', c: '#0c4a3a', size: 70, a: 22 }], cell: '#0d170f', op: 66, line: true, corners: 'round', tint: 'spectrum', acc: '#1ec97a', pal: 't_ivy' },
  cypress: { name: 'Cypress', fam: 'Greens', base: '#04090a', fades: [{ at: 'b', c: '#1e6a50', size: 100, a: 34 }], cell: '#0b1714', op: 88, line: false, corners: 'normal', tint: 'spectrum', acc: '#04cca8', pal: 't_cypress' },
  jade: { name: 'Jade', fam: 'Teals', base: '#05100a', fades: [{ at: 'l', c: '#0d8a4c', size: 90, a: 32 }, { at: 'br', c: '#0a6a40', size: 70, a: 26 }], cell: '#0f1d18', op: 60, line: true, corners: 'normal', tint: 'spectrum', acc: '#08e092', pal: 't_jade' },
  mint: { name: 'Mint', fam: 'Teals', base: '#08100e', fades: [{ at: 'tr', c: '#3ad0a0', size: 100, a: 19 }, { at: 'bl', c: '#1a8a6a', size: 75, a: 16 }], cell: '#12201c', op: 65, line: true, corners: 'round', tint: 'spectrum', acc: '#1ef4bb', pal: 't_mint' },
  spiral: { name: 'Spiral', fam: 'Teals', base: '#071012', fades: [{ at: 'br', c: '#20a090', size: 100, a: 24 }, { at: 'tl', c: '#1c4a7a', size: 80, a: 22 }, { at: 'tr', c: '#0e6a6a', size: 40, a: 14 }], cell: '#0f1c1e', op: 55, line: true, corners: 'round', tint: 'spectrum', acc: '#10e2cf', pal: 't_spiral' },
  offshore: { name: 'Offshore', fam: 'Teals', base: '#0a1a1c', fades: [{ at: 'r', c: '#0f6a7a', size: 100, a: 30 }], cell: '#0c1c1e', op: 85, line: false, corners: 'round', tint: 'spectrum', acc: '#16c8e0', pal: 't_offshore' },
  'pier-lights': { name: 'Pier lights', fam: 'Teals', base: '#050b0d', fades: [{ at: 'b', c: '#148a90', size: 70, a: 26 }, { at: 'tl', c: '#b06a30', size: 45, a: 12 }], cell: '#0e171a', op: 70, line: true, corners: 'normal', tint: 'spectrum', acc: '#0bd1db', pal: 't_pier-lights' },
  'cyan-line': { name: 'Cyan line', fam: 'Teals', base: '#080c0e', fades: [{ at: 't', c: '#126a78', size: 100, a: 16 }], cell: '#0b1c20', op: 100, line: true, corners: 'sharp', tint: 'accent', acc: '#2ad4e0', pal: 't_cyan-line' },
  'dusk-tide': { name: 'Dusk tide', fam: 'Teals', base: '#060c10', fades: [{ at: 'b', c: '#0f8a88', size: 90, a: 30 }, { at: 'tr', c: '#5a3a90', size: 45, a: 14 }], cell: '#0e171c', op: 60, line: true, corners: 'round', tint: 'spectrum', acc: '#13ddd4', pal: 't_dusk-tide' },
  deepsea: { name: 'Deep sea', fam: 'Teals', base: '#061012', fades: [{ at: 'bl', c: '#0f6a7a', size: 90, a: 34 }, { at: 'tr', c: '#1a3a7a', size: 70, a: 26 }], cell: '#0f1c20', op: 60, line: true, corners: 'round', tint: 'spectrum', acc: '#15d8eb', pal: 't_deepsea' },
  frostwater: { name: 'Frostwater', fam: 'Teals', base: '#0a1215', fades: [{ at: 'tl', c: '#5ad8e0', size: 70, a: 12 }, { at: 'br', c: '#2a90b0', size: 60, a: 16 }], cell: '#0f2228', op: 65, line: true, corners: 'normal', tint: 'spectrum', acc: '#8cd8e4', pal: 't_frostwater' },
  'night-lagoon': { name: 'Night lagoon', fam: 'Teals', base: '#050a10', fades: [{ at: 'b', c: '#127a8a', size: 90, a: 26 }, { at: 'tl', c: '#22306a', size: 70, a: 22 }], cell: '#0d1520', op: 60, line: true, corners: 'round', tint: 'spectrum', acc: '#00b4cc', pal: 't_night-lagoon' },
  arctic: { name: 'Arctic', fam: 'Blues', base: '#0b1014', fades: [{ at: 'tr', c: '#7ad0f0', size: 80, a: 11 }], cell: '#0f171f', op: 70, line: true, corners: 'round', tint: 'spectrum', acc: '#94d3fd', pal: 't_arctic' },
  slate: { name: 'Slate', fam: 'Blues', base: '#0c0e11', fades: [{ at: 't', c: '#4a6a94', size: 85, a: 34 }], cell: '#11161c', op: 85, line: true, corners: 'normal', tint: 'accent', acc: '#7aa2d6', pal: 't_slate' },
  navy: { name: 'Navy', fam: 'Blues', base: '#050a18', fades: [{ at: 'b', c: '#10265a', size: 100, a: 30 }], cell: '#0a132c', op: 100, line: true, corners: 'sharp', tint: 'accent', acc: '#8aa4d8', pal: 't_navy' },
  storm: { name: 'Storm', fam: 'Blues', base: '#0c0e12', fades: [{ at: 't', c: '#5a6a8a', size: 90, a: 26 }, { at: 'br', c: '#3a4a6a', size: 70, a: 22 }], cell: '#13171c', op: 75, line: true, corners: 'normal', tint: 'spectrum', acc: '#7a9cf0', pal: 't_storm' },
  blueprint: { name: 'Blueprint', fam: 'Blues', base: '#09152b', fades: [{ at: 'tr', c: '#2f6fd0', size: 60, a: 13 }], cell: '#081429', op: 85, line: true, corners: 'sharp', tint: 'accent', acc: '#8ec5ff', pal: 't_blueprint' },
  zenith: { name: 'Zenith', fam: 'Blues', base: '#060914', fades: [{ at: 't', c: '#2a5aff', size: 45, a: 45 }], cell: '#0f1530', op: 85, line: true, corners: 'sharp', tint: 'spectrum', acc: '#7397fe', pal: 't_zenith' },
  midnight: { name: 'Midnight', fam: 'Blues', base: '#070a14', fades: [{ at: 't', c: '#1e3a8a', size: 95, a: 34 }], cell: '#10162a', op: 70, line: true, corners: 'normal', tint: 'spectrum', acc: '#739fff', pal: 't_midnight' },
  cobalt: { name: 'Cobalt', fam: 'Blues', base: '#080b16', fades: [{ at: 'l', c: '#2a4ae0', size: 80, a: 30 }], cell: '#121730', op: 55, line: true, corners: 'sharp', tint: 'spectrum', acc: '#7890ea', pal: 't_cobalt' },
  sapphire: { name: 'Sapphire', fam: 'Blues', base: '#070b1c', fades: [{ at: 'tl', c: '#2546c8', size: 75, a: 32 }, { at: 'br', c: '#1a6fd6', size: 60, a: 24 }], cell: '#0f1733', op: 60, line: true, corners: 'round', tint: 'spectrum', acc: '#7699fe', pal: 't_sapphire' },
  horizon: { name: 'Horizon', fam: 'Blues', base: '#080b14', fades: [{ at: 'b', c: '#3a6ae0', size: 100, a: 28 }, { at: 't', c: '#0f1a3a', size: 100, a: 30 }], cell: '#121a30', op: 60, line: true, corners: 'round', tint: 'spectrum', acc: '#88adfe', pal: 't_horizon' },
  ultramarine: { name: 'Ultramarine', fam: 'Blues', base: '#06061a', fades: [{ at: 'bl', c: '#2d2fd0', size: 90, a: 38 }, { at: 'tr', c: '#1f5fe0', size: 55, a: 20 }], cell: '#12133a', op: 55, line: true, corners: 'round', tint: 'spectrum', acc: '#6a72ff', pal: 't_ultramarine' },
  'blue-hour': { name: 'Blue Hour', fam: 'Blues', base: '#090a16', fades: [{ at: 't', c: '#3a4ab8', size: 95, a: 30 }, { at: 'bl', c: '#6a3ab0', size: 55, a: 16 }], cell: '#141632', op: 60, line: true, corners: 'round', tint: 'spectrum', acc: '#98b1ff', pal: 't_blue-hour' },
  cosmos: { name: 'Cosmos', fam: 'Purples', base: '#070614', fades: [{ at: 'tl', c: '#4a2ab0', size: 70, a: 34 }, { at: 'r', c: '#8a2ab0', size: 50, a: 30 }, { at: 'b', c: '#2a3ab0', size: 60, a: 20 }], cell: '#12102a', op: 44, line: true, corners: 'round', tint: 'spectrum', acc: '#a5abea', pal: 't_cosmos' },
  royalviolet: { name: 'Royal Violet', fam: 'Purples', base: '#0a0816', fades: [{ at: 't', c: '#5a2ac0', size: 100, a: 34 }, { at: 'b', c: '#3a1a8a', size: 80, a: 22 }], cell: '#16112a', op: 60, line: true, corners: 'normal', tint: 'spectrum', acc: '#835ff2', pal: 't_royalviolet' },
  lavender: { name: 'Lavender', fam: 'Purples', base: '#0e0d14', fades: [{ at: 'tl', c: '#8a7ad8', size: 85, a: 26 }], cell: '#181620', op: 74, line: true, corners: 'round', tint: 'spectrum', acc: '#aea7ed', pal: 't_lavender' },
  nebula: { name: 'Nebula', fam: 'Purples', base: '#09081a', fades: [{ at: 'tl', c: '#6a2ad0', size: 80, a: 34 }, { at: 'br', c: '#d02a8a', size: 75, a: 28 }, { at: 'tr', c: '#2a6ad0', size: 50, a: 20 }], cell: '#16132a', op: 45, line: true, corners: 'round', tint: 'spectrum', acc: '#ab85f4', pal: 't_nebula' },
  grape: { name: 'Grape', fam: 'Purples', base: '#0e0816', fades: [{ at: 'r', c: '#7a30c0', size: 100, a: 40 }, { at: 'bl', c: '#4a1a8a', size: 60, a: 22 }], cell: '#1e1430', op: 62, line: true, corners: 'normal', tint: 'accent', acc: '#a67df2', pal: 't_grape' },
  orchid: { name: 'Orchid', fam: 'Purples', base: '#0f0a12', fades: [{ at: 't', c: '#b04ad0', size: 90, a: 30 }], cell: '#1b1420', op: 65, line: true, corners: 'round', tint: 'spectrum', acc: '#ca7ce8', pal: 't_orchid' },
  purpurite: { name: 'Purpurite', fam: 'Purples', base: '#0e0612', fades: [{ at: 'tr', c: '#9a1ab0', size: 70, a: 34 }], cell: '#1c0d22', op: 62, line: true, corners: 'sharp', tint: 'spectrum', acc: '#c671fe', pal: 't_purpurite' },
  aubergine: { name: 'Aubergine', fam: 'Purples', base: '#0c070e', fades: [{ at: 'bl', c: '#6e2a7a', size: 95, a: 40 }], cell: '#1a0f1c', op: 82, line: false, corners: 'normal', tint: 'accent', acc: '#ba7bd2', pal: 't_aubergine' },
  byzantium: { name: 'Byzantium', fam: 'Purples', base: '#110614', fades: [{ at: 'l', c: '#902a90', size: 85, a: 34 }], cell: '#200e24', op: 72, line: true, corners: 'sharp', tint: 'accent', acc: '#cf6bd3', pal: 't_byzantium' },
  plum: { name: 'Plum', fam: 'Purples', base: '#0f080d', fades: [{ at: 'bl', c: '#7a2a6a', size: 90, a: 34 }], cell: '#1c1119', op: 70, line: true, corners: 'normal', tint: 'spectrum', acc: '#cb6ab2', pal: 't_plum' },
  mulberry: { name: 'Mulberry', fam: 'Purples', base: '#10070f', fades: [{ at: 'b', c: '#902a60', size: 95, a: 32 }, { at: 'tr', c: '#4a2a9a', size: 50, a: 18 }], cell: '#1e1020', op: 70, line: true, corners: 'normal', tint: 'spectrum', acc: '#df67ae', pal: 't_mulberry' },
  'fuchsia-night': { name: 'Fuchsia Night', fam: 'Pinks', base: '#0e070c', fades: [{ at: 'b', c: '#c21d8a', size: 100, a: 26 }], cell: '#1d0f19', op: 55, line: true, corners: 'normal', tint: 'spectrum', acc: '#ed4fd1', pal: 't_fuchsia-night' },
  'pink-line': { name: 'Pink Line', fam: 'Pinks', base: '#12080e', fades: [{ at: 'bl', c: '#d0508a', size: 90, a: 24 }], cell: '#20101a', op: 60, line: true, corners: 'sharp', tint: 'accent', acc: '#e987b2', pal: 't_pink-line' },
  'pink-glass': { name: 'Pink Glass', fam: 'Pinks', base: '#0f080d', fades: [{ at: 'b', c: '#e04a96', size: 100, a: 22 }, { at: 'tl', c: '#a03a7a', size: 70, a: 18 }], cell: '#1e1219', op: 35, line: true, corners: 'round', tint: 'spectrum', acc: '#fe76c2', pal: 't_pink-glass' },
  blossom: { name: 'Blossom', fam: 'Pinks', base: '#110a0e', fades: [{ at: 'tl', c: '#e05a9a', size: 85, a: 30 }, { at: 'br', c: '#a03a7a', size: 75, a: 24 }], cell: '#1e1419', op: 60, line: true, corners: 'round', tint: 'spectrum', acc: '#df94c3', pal: 't_blossom' },
  azalea: { name: 'Azalea', fam: 'Pinks', base: '#12080e', fades: [{ at: 'tr', c: '#e83c9a', size: 85, a: 28 }, { at: 'b', c: '#8a2a6a', size: 90, a: 22 }, { at: 'l', c: '#ff7ab8', size: 40, a: 10 }], cell: '#200f19', op: 66, line: true, corners: 'round', tint: 'spectrum', acc: '#fe5fb7', pal: 't_azalea' },
  sakura: { name: 'Sakura', fam: 'Pinks', base: '#120d10', fades: [{ at: 'tr', c: '#f0a0c0', size: 80, a: 20 }, { at: 'bl', c: '#c07090', size: 70, a: 18 }], cell: '#1f161b', op: 65, line: true, corners: 'round', tint: 'spectrum', acc: '#fcb1cc', pal: 't_sakura' },
  'rose-inlay': { name: 'Rose Inlay', fam: 'Pinks', base: '#26131d', fades: [{ at: 't', c: '#e0609a', size: 100, a: 12 }], cell: '#12080d', op: 92, line: true, corners: 'normal', tint: 'spectrum', acc: '#f381b4', pal: 't_rose-inlay' },
  'dusk-bloom': { name: 'Dusk Bloom', fam: 'Pinks', base: '#0e080c', fades: [{ at: 'b', c: '#ff5a78', size: 100, a: 30 }, { at: 'tr', c: '#a03ab0', size: 60, a: 24 }], cell: '#1c1218', op: 58, line: true, corners: 'normal', tint: 'spectrum', acc: '#ff7191', pal: 't_dusk-bloom' },
  camellia: { name: 'Camellia', fam: 'Pinks', base: '#110a0d', fades: [{ at: 't', c: '#e0507a', size: 100, a: 22 }], cell: '#23121a', op: 80, line: true, corners: 'sharp', tint: 'spectrum', acc: '#ff6692', pal: 't_camellia' },
  rose: { name: 'Rose', fam: 'Pinks', base: '#120c0d', fades: [{ at: 'b', c: '#b85a6a', size: 95, a: 26 }], cell: '#1c1314', op: 75, line: true, corners: 'round', tint: 'spectrum', acc: '#df8797', pal: 't_rose' },
  flamingo: { name: 'Flamingo', fam: 'Pinks', base: '#120a0c', fades: [{ at: 'tl', c: '#ff5a8a', size: 80, a: 30 }, { at: 'br', c: '#ff9a4a', size: 75, a: 26 }], cell: '#1f1416', op: 60, line: true, corners: 'normal', tint: 'spectrum', acc: '#ff4994', pal: 't_flamingo' },
  toxic: { name: 'Toxic', fam: 'Mixes', base: '#070a05', fades: [{ at: 'bl', c: '#7ad010', size: 85, a: 26 }, { at: 'tr', c: '#d0d010', size: 60, a: 18 }], cell: '#10170a', op: 60, line: true, corners: 'sharp', tint: 'spectrum', acc: '#a5e212', pal: 't_toxic' },
  circuit: { name: 'Circuit', fam: 'Mixes', base: '#09090b', fades: [{ at: 'l', c: '#f0e010', size: 60, a: 18 }, { at: 'r', c: '#10e0f0', size: 60, a: 18 }], cell: '#121519', op: 70, line: true, corners: 'sharp', tint: 'spectrum', acc: '#dbec18', pal: 't_circuit' },
  tropical: { name: 'Tropical', fam: 'Mixes', base: '#071010', fades: [{ at: 'bl', c: '#10b0a0', size: 85, a: 28 }, { at: 'tr', c: '#ff8a3a', size: 70, a: 24 }], cell: '#0c1918', op: 58, line: true, corners: 'normal', tint: 'spectrum', acc: '#ffa04a', pal: 't_tropical' },
  inkwell: { name: 'Inkwell', fam: 'Mixes', base: '#070a14', fades: [{ at: 'tl', c: '#2a3a9a', size: 80, a: 26 }], cell: '#200e18', op: 60, line: true, corners: 'sharp', tint: 'spectrum', acc: '#fd90c2', pal: 't_inkwell' },
  mosaic: { name: 'Mosaic', fam: 'Mixes', base: '#07080f', fades: [{ at: 'tl', c: '#2a4ad0', size: 75, a: 30 }, { at: 'br', c: '#c8902a', size: 70, a: 22 }], cell: '#0e1226', op: 62, line: true, corners: 'sharp', tint: 'spectrum', acc: '#91acfd', pal: 't_mosaic' },
  peacock: { name: 'Peacock', fam: 'Mixes', base: '#070c10', fades: [{ at: 'tl', c: '#1a8a9a', size: 80, a: 30 }, { at: 'br', c: '#6a3ac0', size: 75, a: 28 }], cell: '#0e1722', op: 60, line: true, corners: 'round', tint: 'spectrum', acc: '#9a5cf0', pal: 't_peacock' },
  prism: { name: 'Prism', fam: 'Mixes', base: '#0a0a10', fades: [{ at: 'tl', c: '#ff5a5a', size: 60, a: 22 }, { at: 'tr', c: '#5aff9a', size: 60, a: 18 }, { at: 'b', c: '#5a8aff', size: 80, a: 24 }], cell: '#15151f', op: 50, line: true, corners: 'round', tint: 'spectrum', acc: '#c0b0ff', pal: 't_prism' },
  twilight: { name: 'Twilight', fam: 'Mixes', base: '#0d0a12', fades: [{ at: 'b', c: '#d0703a', size: 80, a: 22 }, { at: 't', c: '#3a3a9a', size: 85, a: 30 }], cell: '#18142a', op: 55, line: true, corners: 'normal', tint: 'spectrum', acc: '#f0a060', pal: 't_twilight' },
  aurora: { name: 'Aurora', fam: 'Mixes', base: '#0a0b14', fades: [{ at: 'tl', c: '#7052e0', size: 75, a: 38 }, { at: 'br', c: '#1ca8be', size: 80, a: 30 }], cell: '#121326', op: 55, line: true, corners: 'round', tint: 'spectrum', acc: '#9d8cff', pal: 't_aurora' },
  neon: { name: 'Neon', fam: 'Mixes', base: '#0b0c10', fades: [{ at: 'l', c: '#2f6fe0', size: 60, a: 30 }, { at: 'r', c: '#e0407a', size: 60, a: 26 }], cell: '#14151c', op: 55, line: true, corners: 'sharp', tint: 'spectrum', acc: '#93b4fd', pal: 't_neon' },
  plasma: { name: 'Plasma', fam: 'Mixes', base: '#0c060c', fades: [{ at: 'tl', c: '#4a3af0', size: 70, a: 26 }, { at: 'b', c: '#f03a8a', size: 70, a: 24 }, { at: 'r', c: '#f0703a', size: 45, a: 16 }], cell: '#170c1a', op: 58, line: true, corners: 'sharp', tint: 'spectrum', acc: '#ff5aa0', pal: 't_plasma' },
  vapor: { name: 'Vapor', fam: 'Mixes', base: '#0e0a14', fades: [{ at: 'tl', c: '#ff6ad0', size: 75, a: 26 }, { at: 'br', c: '#6ae0ff', size: 75, a: 24 }], cell: '#120d1c', op: 56, line: true, corners: 'round', tint: 'spectrum', acc: '#ffa9e6', pal: 't_vapor' },
  synthwave: { name: 'Synthwave', fam: 'Mixes', base: '#0c0814', fades: [{ at: 'b', c: '#ff3a9a', size: 90, a: 32 }, { at: 't', c: '#2ac0e0', size: 70, a: 22 }], cell: '#18122a', op: 50, line: true, corners: 'sharp', tint: 'spectrum', acc: '#ff4fae', pal: 't_synthwave' },
  sunset: { name: 'Sunset', fam: 'Mixes', base: '#0d0a0a', fades: [{ at: 'b', c: '#d9572b', size: 95, a: 30 }, { at: 'tr', c: '#7a34b8', size: 55, a: 22 }], cell: '#1c1515', op: 60, line: true, corners: 'normal', tint: 'spectrum', acc: '#ff8c42', pal: 't_sunset' },
};
const lcHex = c => c.toLowerCase(), clampN = (v, lo, hi, d) => v !== null && v !== '' && Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : d;
const cleanFade = f => f && FADE_AT[f.at] && isHex(f.c) ? { at: f.at, c: lcHex(f.c), size: clampN(f.size, 20, 100, 70), a: clampN(f.a, 5, 80, 30) } : null;
// a saved look made whole. An old one (cards and a colour) opens as its theme with the colour it had:
// Standard as Classic, OLED (and Outline) as OLED, Soft as Soft
const THEME_GONE = { warm: 'caramel', ingot: 'classic', chestnut: 'classic', berry: 'classic', pomegranate: 'classic', fudge: 'classic', merlot: 'classic', 'berry-dusk': 'classic', tanzanite: 'classic', canopy: 'classic', drizzle: 'classic', bullion: 'classic', scarlet: 'classic', inlet: 'classic' };   // (themes taken out: Warm's nearest is Caramel; the others cut, and anything else unknown, Classic)
function cleanLook(o) {
  o = o && typeof o === 'object' ? o : {};
  if (o.theme && !THEME_PRESETS[o.theme] && !o.cards) { const to = THEME_GONE[o.theme] || 'classic'; o = o.changed === true ? Object.assign({}, o, { theme: to }) : Object.assign(clone(THEME_PRESETS[to]), { theme: to, changed: false, pops: o.pops }); }   // (a theme taken out: its nearest, as it came or with your changes)
  const theme = THEME_PRESETS[o.theme] ? o.theme : o.cards === 'oled' || o.cards === 'outline' ? 'oled' : o.cards === 'soft' ? 'soft' : 'classic', P = THEME_PRESETS[theme];
  const own = isHex(o.base) && isHex(o.cell);   // (a newer look: its own background and cells)
  const seen = new Set(), fades = own && Array.isArray(o.fades) ? o.fades.map(cleanFade).filter(f => f && !seen.has(f.at) && seen.add(f.at)) : P.fades.map(f => Object.assign({}, f));
  const r = { theme, changed: own && o.changed === true, base: own ? lcHex(o.base) : P.base, fades, cell: own ? lcHex(o.cell) : P.cell, op: own ? clampN(o.op, 0, 100, P.op) : P.op, line: own ? o.line !== false : P.line,
    corners: own && THEMES.corners.includes(o.corners) ? o.corners : P.corners, tint: THEMES.tint.includes(o.tint) ? o.tint : 'none', acc: isHex(o.acc) ? lcHex(o.acc) : ACC0,
    pal: Object.prototype.hasOwnProperty.call(PALETTES, o.pal) ? o.pal : 'muted', pops: o.pops === 'view' ? 'view' : 'cells' };   // (popups: Cells unless View was picked)
  // (the Look page: corners in px and the outline's strength from its sliders, kept only when set; the saved look it came from)
  const rad = own ? clampN(o.rad, 0, 24, null) : null, la = own ? clampN(o.lineA, 10, 200, 100) : 100;
  if (rad != null) r.rad = rad; if (la !== 100) r.lineA = la; if (typeof o.from === 'string' && o.from) r.from = o.from.slice(0, 32);
  return r;
}
// a saved look: its id, name, the look (as cleanLook makes it, not its popups) and its categories' own colours
const cleanSaved = a => { const seen = new Set(); return (Array.isArray(a) ? a : []).filter(x => x && typeof x === 'object' && typeof x.id === 'string' && x.id && x.look && typeof x.look === 'object' && !seen.has(x.id) && seen.add(x.id)).slice(0, 12).map(x => {
  const l = cleanLook(Object.assign({}, x.look, { changed: true })); l.changed = false; delete l.from; delete l.pops;
  const cols = x.cols && typeof x.cols === 'object' ? Object.fromEntries(Object.entries(x.cols).filter(([k, v]) => k && isHex(v)).slice(0, 64).map(([k, v]) => [k, v.toLowerCase()])) : {};
  return { id: x.id.slice(0, 32), name: (typeof x.name === 'string' && x.name.trim() ? x.name.trim() : 'Saved').slice(0, 40), look: l, cols }; }); };
// (white accents: a saved Classic or OLED look still on the old blue its theme or palette gave it takes the
// white, once, as it loads; any other keeps its colour. An old OLED with Muted, which shows nowhere under Mono, gets
// its own palette, so it isn't "changed")
const lookUp = o => {
  if (!o || typeof o !== 'object' || o.from) return o;
  const th = o.theme || (o.cards === 'oled' || o.cards === 'outline' ? 'oled' : o.cards === 'soft' ? 'soft' : 'classic');
  if (!ACC_OLD[th]) return o;
  o = Object.assign({}, o);
  if (isHex(o.acc) && Object.values(ACC_OLD).includes(o.acc.toLowerCase()) && (o.pal == null || ['muted', 't_oled', 't_classic'].includes(o.pal))) o.acc = ACC0;
  if (th === 'oled' && o.pal === 'muted' && (o.tint == null || o.tint === 'none')) o.pal = 't_oled';
  return o;
};
const lookPlain = () => S.look.theme === 'classic' && !S.look.changed && S.look.tint === 'none' && S.look.acc === ACC0 && S.look.pal === 'muted' && S.look.pops !== 'view' && S.look.rad == null && S.look.lineA == null && !S.look.from;
// colours: a hex mixed toward another (t of b), as rgba, its hue, and one made from a hue
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// (edit mode's lines and outlines are the accent, lifted toward white when it is too dark to see on the dark view: its
// light at least 0.18)
const relLum = h => { const [r, g, b] = hexRgb(h).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const editCol = h => { if (!isHex(h || '')) return ACC0; let c = h; for (let i = 0; i < 12 && relLum(c) < 0.18; i++) c = mixHex(c, '#ffffff', 0.12); return c; };
// (Mono shows the accent nowhere: edit mode's colour
// is the plain white there; the look keeps its accent for Accent and Spectrum)
const editOf = L => editCol(L.tint === 'none' ? ACC0 : L.acc);
const rgbaOf = (h, a) => 'rgba(' + hexRgb(h).join(', ') + ', ' + a + ')';
function hueOf(h) { const [r, g, b] = hexRgb(h).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return [0, 0]; const l = (mx + mn) / 2; return [(mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, (l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)) * 100]; }
function lookHsl(h, s, l) { h = ((h % 360) + 360) % 360; s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); }
// Match: each part's colour spread between the fades' hues (one fade: around its hue; none: around the base's, or
// Muted's when the base is a grey), light enough to read on the cells; its accent the first fade's hue
function palMatch(L) {
  let hs = L.fades.map(f => hueOf(f.c)).filter(x => x[1] >= 15).map(x => x[0]);   // (a grey or white fade has no hue: it would read as red)
  if (!hs.length) { const [h, s] = hueOf(L.base); if (s < 15) return [Object.assign({}, PALETTES.muted[1]), PALETTES.muted[2]]; hs = [h]; }
  const d = hs.length > 1 ? ((hs[1] - hs[0] + 540) % 360) - 180 : 0;
  const pts = hs.length > 1 ? [-0.15, 0.12, 0.38, 0.62, 0.88, 1.15].map(t => hs[0] + d * t) : [-60, -30, 0, 30, 60, 90].map(x => hs[0] + x);
  const o = {}; ['game', 'gpu', 'mem', 'drive', 'cpu', 'fan'].forEach((k, i) => { o[k] = lookHsl(pts[i], 65, 70); });
  return [o, lookHsl(hs[0], 70, 72)];
}
// the background (its fades over the base), a cell's fill (see-through below 100%), its line
const bgiOf = L => L.fades.map(f => { const [x, y] = FADE_AT[f.at], w = f.size * (y === 50 ? 0.9 : 1.15), h = f.size * (x === 50 ? 0.9 : 1.25);
  return 'radial-gradient(' + w + '% ' + h + '% at ' + x + '% ' + y + '%, ' + rgbaOf(f.c, f.a / 100) + ', transparent 72%)'; }).concat([L.base]).join(', ');
const tileOf = L => L.op >= 100 ? L.cell : rgbaOf(L.cell, L.op / 100);
const solidOf = L => mixHex(L.base, L.cell, L.op / 100);   // (a see-through cell over the base)
const lineOf = L => L.line ? mixHex(solidOf(L), '#ffffff', Math.min(1, (0.0655 + (1 - L.op / 100) * 0.0835) * (L.lineA || 100) / 100)) : 'transparent';   // (the less cell, the brighter its line: OLED's still shows)
// the tokens: the popups, drawers, fields and Settings in the cells' colour. Classic gives the greys of before exactly
function lookVars(L) {
  const solid = solidOf(L), line = lineOf(L), tile = tileOf(L), R = L.rad != null ? [(L.rad / 13).toFixed(3) + 'rem', (L.rad / 13 + 0.15).toFixed(3) + 'rem'] : { sharp: ['0.25rem', '0.35rem'], normal: ['0.77rem', '0.92rem'], round: ['1.05rem', '1.2rem'] }[L.corners], up = t => mixHex(solid, '#ffffff', t);
  return { '--bg': L.base, '--bgi': bgiOf(L), '--tile': tile, '--tile-solid': solid, '--tile-line': line, '--card-line': L.line ? mixHex(solid, '#ffffff', Math.min(1, (0.0611 + (1 - L.op / 100) * 0.0879) * (L.lineA || 100) / 100)) : 'transparent',   // (a step under the tile's: Classic #232323, OLED #262626, as before)
    '--nav': tile, '--nav-line': line,
    '--rule': L.line ? up(0.0556 + (1 - L.op / 100) * 0.045) : 'transparent', '--tile-sh': L.line ? 'none' : '0 1px 0 rgba(255, 255, 255, 0.03) inset, 0 6px 18px rgba(0, 0, 0, 0.35)',
    '--tile-r': R[0], '--card-r': R[1], '--side': mixHex(L.base, solid, 0.25), '--panel': solid, '--raise': up(0.028), '--line': up(0.0655), '--line2': up(0.1282),
    '--pop': solid, '--pop-line': up(0.1), '--pop2': up(0.0043), '--pop2-line': up(0.106), '--box': up(0.017), ...gToks(L) };
}
// every grey a surface had, made the look's, so a theme holds everywhere: the same step from the cells' colour as
// from Classic's #151515, toward white or black, so
// Classic keeps its greys exactly. deck.css reads them as var(--gNN, #nnnnnn); gv() gives one to what the page draws
const G_LV = ['0f', '10', '12', '14', '15', '16', '17', '18', '19', '1a', '1b', '1c', '1d', '1e', '1f', '20', '21', '22', '23', '24', '25', '26', '28', '2a', '2b', '2c', '2e', '30', '33', '34', '36', '3a', '44', '47', '4a', '55', '6a', '70', '8a'];   // (70: dim text, over 3:1 on the cells, the rows on them and a look's glow)
// (OLED: cells darker than a near-black floor step their greys from the floor, so popups, menus and
// panels keep their rows and lines on a black view; the view's own colours are the look's, not these)
const G_FLOOR = '#0d0d0d', G_FLUM = relLum(G_FLOOR);
const gBase = L => { const s = solidOf(L); if (relLum(s) >= G_FLUM) return s; const c = hexRgb(s); for (let k = 1; k <= 13; k++) { const h = '#' + c.map(v => Math.min(255, v + k).toString(16).padStart(2, '0')).join(''); if (relLum(h) >= G_FLUM) return h; } return G_FLOOR; };   // (lifted by the same step on each channel: a near-black's tint kept; black becomes #0d0d0d)
const gOf = (L, v) => { const s = gBase(L); return v >= 0x15 ? mixHex(s, '#ffffff', (v - 0x15) / 234) : mixHex(s, '#000000', (0x15 - v) / 0x15); };
const gToks = L => { const o = {}; for (const h of G_LV) o['--g' + h] = gOf(L, parseInt(h, 16)); return o; };
const GV = new Map(), gv = h => { let c = GV.get(h); if (c === undefined) { c = gOf(S.look, parseInt(h.slice(1, 3), 16)); GV.set(h, c); } return c; };
function applyLook() {
  const d = document.documentElement, L = S.look, m = palMatch(L);
  d.classList.add('lk-now'); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.remove('lk-now')));   // (a new look all at once: tiles faded over 300 ms behind the rest)
  PALETTES.match[1] = m[0]; PALETTES.match[2] = m[1];   // (Match always the current background's: its dots in Colours too)
  delete d.dataset.cards; d.dataset.tint = L.tint; d.dataset.pops = L.pops; d.style.setProperty('--acc', L.acc); d.style.setProperty('--edit', editOf(L)); GV.clear();
  const v = lookVars(L); for (const k in v) d.style.setProperty(k, v[k]);
  TINT.clear(); paintGc();
}
