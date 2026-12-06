// Spectrum: a category takes the colour you gave it (cat.col, saved with the layout), else the colour of the part most
// of its cells read (more than half of those that tell); a mix, or readings of nothing in particular (the board, the
// network, your own), stay grey
// (the palettes: [name, a colour per part, the accent]: each one a family of its own or a set of clearly different
// hues)
const PALETTES = {
  match: ['Match', { game: '#a99bdc', gpu: '#74c69d', cpu: '#7fa6e8', mem: '#4fb8ad', drive: '#8fa0c8', fan: '#6cc8d8' }, '#ffffff'],   // (the background's: applyLook sets it)
  muted: ['Muted', { game: '#a99bdc', gpu: '#74c69d', cpu: '#7fa6e8', mem: '#4fb8ad', drive: '#8fa0c8', fan: '#6cc8d8' }, '#ffffff'],   // (Classic's: its white accent)
  dusk: ['Dusk', { game: '#8fa0c8', gpu: '#d98aa8', cpu: '#c79ad6', mem: '#a99bdc', drive: '#4fb8ad', fan: '#74c69d' }, '#c79ad6'],
  fire: ['Fire', { game: '#ff7a5c', gpu: '#ff9f43', cpu: '#ffc15e', mem: '#f6d06f', drive: '#e8735a', fan: '#ff5d73' }, '#ff9f43'],
  ocean: ['Ocean', { game: '#8c9bff', gpu: '#4cc9f0', cpu: '#4895ef', mem: '#56cfe1', drive: '#6c6fd8', fan: '#64dfdf' }, '#4895ef'],
  forest: ['Forest', { game: '#b5c95a', gpu: '#52b788', cpu: '#95d5b2', mem: '#40a378', drive: '#b7b7a4', fan: '#74c69d' }, '#52b788'],
  sunset: ['Sunset', { game: '#a66cff', gpu: '#ff8c42', cpu: '#ff6b8b', mem: '#ffb05c', drive: '#c77dff', fan: '#f45b9a' }, '#ff8c42'],
  rainbow: ['Rainbow', { game: '#b392f0', gpu: '#85e89d', cpu: '#79b8ff', mem: '#ffab70', drive: '#f97583', fan: '#ffea7f' }, '#79b8ff'],
  candy: ['Candy', { game: '#cdb4db', gpu: '#b9e4a0', cpu: '#a2d2ff', mem: '#ffc8dd', drive: '#ffafcc', fan: '#bde0fe' }, '#a2d2ff'],
  neon: ['Neon', { game: '#c77dff', gpu: '#00f5a0', cpu: '#00bbf9', mem: '#fee440', drive: '#f15bb5', fan: '#00f5d4' }, '#00bbf9'],
  rose: ['Rose', { game: '#c77dff', gpu: '#ff7ab8', cpu: '#ff9ac0', mem: '#f6b0d0', drive: '#e06a9a', fan: '#ffb3c7' }, '#ff7ab8'],
  coffee: ['Coffee', { game: '#c8915f', gpu: '#e3b07a', cpu: '#d29a7a', mem: '#e8cfa8', drive: '#a87a5a', fan: '#c8a878' }, '#c8915f'],
  // (each theme's own: t_<its id>)
  't_oled': ['OLED', { game: '#9cb0f4', gpu: '#d8b0f0', cpu: '#7fdcd6', mem: '#c4ccdc', drive: '#8c94e8', fan: '#b4e8f0' }, '#ffffff'],
  't_halftone': ['Halftone', { game: '#4ab8e0', gpu: '#e070b0', cpu: '#d8d098', mem: '#b4a490', drive: '#8a9cc0', fan: '#e88a70' }, '#a8b8cc'],
  't_graphite': ['Graphite', { game: '#9eadc4', gpu: '#b9a6dc', cpu: '#78b2dc', mem: '#d6dde8', drive: '#88c3c4', fan: '#a7c4a2' }, '#9aa5b4'],
  't_smoke': ['Smoke', { game: '#9c94c0', gpu: '#e89a70', cpu: '#7fb0b8', mem: '#c8b8a8', drive: '#b884a8', fan: '#c0b890' }, '#c6c6cc'],
  't_chrome': ['Chrome', { game: '#c2d0e2', gpu: '#dcaab0', cpu: '#a7bcb2', mem: '#ece0c4', drive: '#e0a988', fan: '#94acd4' }, '#c2d0e2'],
  't_classic': ['Classic', { game: '#9aaed4', gpu: '#b6a2d0', cpu: '#8ec8c4', mem: '#e6dcc6', drive: '#b2c68e', fan: '#d6a88a' }, '#ffffff'],
  't_stone': ['Stone', { game: '#d4b48c', gpu: '#c88470', cpu: '#a8a49c', mem: '#e4d8c4', drive: '#a68ea0', fan: '#a07858' }, '#c2b6a8'],
  't_steel': ['Steel', { game: '#8aa4be', gpu: '#c8b48c', cpu: '#9a8fc0', mem: '#c0ccd8', drive: '#a8846e', fan: '#7fa6a8' }, '#8aa4be'],
  't_soft': ['Soft', { game: '#c4a8b8', gpu: '#b0aed4', cpu: '#a8c4ac', mem: '#ece4dc', drive: '#92bcd0', fan: '#d8b898' }, '#c4a8b8'],
  't_carbon': ['Carbon', { game: '#b0c0d8', gpu: '#e8a878', cpu: '#7fa8e0', mem: '#b8a0d0', drive: '#9cd0b8', fan: '#d898a0' }, '#d8d8d8'],
  't_espresso': ['Espresso', { game: '#eda967', gpu: '#f5764b', cpu: '#d9a6c8', mem: '#bb896f', drive: '#c1b795', fan: '#c6675d' }, '#e2a468'],
  't_latte': ['Latte', { game: '#f5c180', gpu: '#f0a070', cpu: '#c08a8a', mem: '#dcc0a0', drive: '#b19dc8', fan: '#8c7458' }, '#f0cfa4'],
  't_saddle': ['Saddle', { game: '#f58e4f', gpu: '#d2616c', cpu: '#f3c9a1', mem: '#fff7e2', drive: '#c5a55c', fan: '#a86f57' }, '#f4a06a'],
  't_leather': ['Leather', { game: '#be4e70', gpu: '#e4a279', cpu: '#a86e88', mem: '#f0d8c8', drive: '#935f44', fan: '#c86a40' }, '#d86a7e'],
  't_fireside': ['Fireside', { game: '#fca47b', gpu: '#b36b61', cpu: '#ccb498', mem: '#f6e8dc', drive: '#837255', fan: '#8da285' }, '#eaa580'],
  't_timber': ['Timber', { game: '#cf9c61', gpu: '#c8714e', cpu: '#d9a7a0', mem: '#8c6d3f', drive: '#ac9a82', fan: '#8ea46f' }, '#d2a06a'],
  't_cognac': ['Cognac', { game: '#f39a4a', gpu: '#f0c080', cpu: '#c8a0c0', mem: '#fbe6cc', drive: '#c07a50', fan: '#946474' }, '#f6aa68'],
  't_copper': ['Copper', { game: '#ee8044', gpu: '#efa390', cpu: '#6ec3ab', mem: '#ffe9df', drive: '#b48659', fan: '#c7b098' }, '#f09a64'],
  't_mocha': ['Mocha', { game: '#eb9e72', gpu: '#ee9aa5', cpu: '#f5d7c3', mem: '#aa8d87', drive: '#c3a0c2', fan: '#a3724f' }, '#e8a684'],
  't_sand': ['Sand', { game: '#e8c792', gpu: '#de7f5e', cpu: '#9cb98d', mem: '#fbf0d6', drive: '#a48a67', fan: '#b38f94' }, '#d9c49a'],
  't_ember': ['Ember', { game: '#ff7a42', gpu: '#ffb35a', cpu: '#ff8fa3', mem: '#ffd4b0', drive: '#d4b2a4', fan: '#a99bbd' }, '#ff6a3d'],
  't_ruby': ['Ruby', { game: '#ff3f6e', gpu: '#ff7e5a', cpu: '#a99cff', mem: '#ffb8cc', drive: '#e85ab0', fan: '#9fa8d8' }, '#ff5c8a'],
  't_garnet': ['Garnet', { game: '#f2507e', gpu: '#ffa090', cpu: '#c46aa8', mem: '#ffd0dc', drive: '#b88aa8', fan: '#d8a088' }, '#f25a84'],
  't_rust': ['Rust', { game: '#ff7a2a', gpu: '#f8b090', cpu: '#c05040', mem: '#b8a090', drive: '#e08a50', fan: '#e8d0b0' }, '#ff7f3a'],
  't_carmine': ['Carmine', { game: '#ff5ca8', gpu: '#ff8466', cpu: '#f4c8a0', mem: '#ffb8d4', drive: '#c87ab0', fan: '#e0a070' }, '#ff80b4'],
  't_coral': ['Coral', { game: '#ff8a6e', gpu: '#ffb48a', cpu: '#c0aef0', mem: '#ffd8c8', drive: '#ff9cb4', fan: '#e0b890' }, '#ff8a70'],
  't_martian': ['Martian', { game: '#ff8a50', gpu: '#ffc890', cpu: '#e08c8c', mem: '#e8c0a8', drive: '#c87050', fan: '#c8a0b0' }, '#ffa070'],
  't_velvet': ['Velvet', { game: '#ff4f86', gpu: '#e8b878', cpu: '#e08aa0', mem: '#ffe0d0', drive: '#b07868', fan: '#ff9a7a' }, '#ff6a98'],
  't_lava': ['Lava', { game: '#ff6418', gpu: '#ff9a00', cpu: '#ff4f8a', mem: '#ffc070', drive: '#d86a60', fan: '#b07868' }, '#ff7a20'],
  't_sunflower': ['Sunflower', { game: '#f0a81e', gpu: '#e8722c', cpu: '#f6c48c', mem: '#ecd89a', drive: '#b9c26a', fan: '#a87848' }, '#f0a020'],
  't_brushedgold': ['Brushed Gold', { game: '#e8a030', gpu: '#98b0d8', cpu: '#c87848', mem: '#e6d2a0', drive: '#e8808a', fan: '#9cc8b0' }, '#e8a030'],
  't_midas': ['Midas', { game: '#f0a828', gpu: '#ff9850', cpu: '#ffd8b0', mem: '#c88a50', drive: '#e8b4a0', fan: '#d07850' }, '#f0a828'],
  't_citrine': ['Citrine', { game: '#f5a800', gpu: '#ff8a3d', cpu: '#ff7f9e', mem: '#f8dc8a', drive: '#c4581a', fan: '#8fd04a' }, '#f5a000'],
  't_gilded': ['Gilded', { game: '#f2b048', gpu: '#d9844a', cpu: '#e3a0b4', mem: '#f0dcc0', drive: '#8fcfb8', fan: '#b8946a' }, '#e3ae51'],
  't_caramel': ['Caramel', { game: '#f8a848', gpu: '#ff7088', cpu: '#ffd4a0', mem: '#a87458', drive: '#e8885a', fan: '#d8b0a0' }, '#f8a040'],
  't_goldleaf': ['Gold Leaf', { game: '#f8b444', gpu: '#d87a8a', cpu: '#f4e0b8', mem: '#c8a878', drive: '#b06048', fan: '#e8987a' }, '#f4b048'],
  't_honeycomb': ['Honeycomb', { game: '#ffb030', gpu: '#ff8466', cpu: '#e0a8e8', mem: '#ffe6b8', drive: '#d88a3a', fan: '#ffd890' }, '#f5a742'],
  't_saffron': ['Saffron', { game: '#ffa040', gpu: '#f59ab8', cpu: '#ff7652', mem: '#ffe0bc', drive: '#b4a0ff', fan: '#a6d38a' }, '#ff9f40'],
  't_evergreen': ['Evergreen', { game: '#4fd08a', gpu: '#b5e36a', cpu: '#4cc3d6', mem: '#e4f2df', drive: '#2f9f68', fan: '#8fc9a6' }, '#4fd08a'],
  't_grove': ['Grove', { game: '#62c46a', gpu: '#e8d8a0', cpu: '#4fc8a0', mem: '#c8ecc0', drive: '#2e8c46', fan: '#b89a78' }, '#62c46a'],
  't_cypress': ['Cypress', { game: '#04cca8', gpu: '#7fe0a0', cpu: '#3fb8e0', mem: '#c8f0ea', drive: '#1f9f8a', fan: '#8fb8f0' }, '#04cca8'],
  't_clover': ['Clover', { game: '#2fe472', gpu: '#a0e8c0', cpu: '#3fa060', mem: '#e0f0c0', drive: '#e0a0d0', fan: '#88c070' }, '#2fe472'],
  't_ivy': ['Ivy', { game: '#1ec97a', gpu: '#7fd860', cpu: '#3aa8a0', mem: '#c0e8b0', drive: '#5a9a50', fan: '#c8c888' }, '#1ec97a'],
  't_pinewood': ['Pinewood', { game: '#10b870', gpu: '#d08848', cpu: '#2aa8a0', mem: '#c0e8c8', drive: '#1f8a50', fan: '#e8c8a0' }, '#10b870'],
  't_matrix': ['Matrix', { game: '#c4ff6a', gpu: '#2af06a', cpu: '#8affd0', mem: '#40c8f0', drive: '#c8d4c8', fan: '#e0f0a0' }, '#2aff6a'],
  't_malachite': ['Malachite', { game: '#1ceca7', gpu: '#8ae070', cpu: '#4ac8c0', mem: '#b7f6e2', drive: '#12a07a', fan: '#c8e8a0' }, '#1ceca7'],
  't_nettle': ['Nettle', { game: '#7ad030', gpu: '#c0e848', cpu: '#3fb0b0', mem: '#c8eab0', drive: '#3f9a40', fan: '#80a860' }, '#7ad030'],
  't_moss': ['Moss', { game: '#a8c060', gpu: '#c8a070', cpu: '#7fc0a8', mem: '#e0e8c8', drive: '#6f8a3c', fan: '#9fd890' }, '#a8c060'],
  't_sage': ['Sage', { game: '#8fca98', gpu: '#c8d890', cpu: '#5aa8a8', mem: '#d0e8c0', drive: '#4f9070', fan: '#98b8a8' }, '#78e47f'],
  't_deepsea': ['Deep sea', { game: '#15d8eb', gpu: '#5b8cff', cpu: '#3cf0c4', mem: '#c2f2fa', drive: '#a88cff', fan: '#1ea4c4' }, '#15d8eb'],
  't_jade': ['Jade', { game: '#08e092', gpu: '#a8d8b0', cpu: '#2ab8b8', mem: '#e8f0c8', drive: '#5aa880', fan: '#88e8e0' }, '#08e092'],
  't_offshore': ['Offshore', { game: '#16c8e0', gpu: '#9cc870', cpu: '#5a8ce8', mem: '#d0f4f4', drive: '#58e0a8', fan: '#2a8cb8' }, '#16c8e0'],
  't_cyan-line': ['Cyan line', { game: '#2ad4e0', gpu: '#8af0f8', cpu: '#12a0b0', mem: '#7ad8c0', drive: '#4ab8f0', fan: '#a0c8d0' }, '#2ad4e0'],
  't_pier-lights': ['Pier lights', { game: '#24f3ff', gpu: '#ffb860', cpu: '#4ab8d0', mem: '#d0a070', drive: '#e8805a', fan: '#2cc8a8' }, '#0bd1db'],
  't_spiral': ['Spiral', { game: '#10e2cf', gpu: '#6a9cdc', cpu: '#7ef0b0', mem: '#f0dcea', drive: '#3cb8d8', fan: '#b4a8f0' }, '#10e2cf'],
  't_dusk-tide': ['Dusk tide', { game: '#13ddd4', gpu: '#b48cff', cpu: '#4ab0e8', mem: '#d8c8ff', drive: '#e890d8', fan: '#6ce8b0' }, '#13ddd4'],
  't_night-lagoon': ['Night lagoon', { game: '#00b4cc', gpu: '#6a74ff', cpu: '#00cca8', mem: '#a8c0ff', drive: '#a868f0', fan: '#2a7cc0' }, '#00b4cc'],
  't_frostwater': ['Frostwater', { game: '#8cd8e4', gpu: '#8ab4f4', cpu: '#90e8b8', mem: '#b8f0e0', drive: '#48bcb8', fan: '#4f80b8' }, '#8cd8e4'],
  't_mint': ['Mint', { game: '#1ef4bb', gpu: '#4ad8f0', cpu: '#a8ec84', mem: '#d0f8ec', drive: '#7ab8ff', fan: '#3aa888' }, '#1ef4bb'],
  't_blue-hour': ['Blue Hour', { game: '#8c9cff', gpu: '#c08cff', cpu: '#62b6ff', mem: '#dcd8ff', drive: '#e89ad6', fan: '#86d2f2' }, '#98b1ff'],
  't_ultramarine': ['Ultramarine', { game: '#7479ff', gpu: '#4caeff', cpu: '#b07aff', mem: '#ccd3ff', drive: '#33d4e6', fan: '#5f8cf0' }, '#6a72ff'],
  't_sapphire': ['Sapphire', { game: '#3a70f8', gpu: '#b098ff', cpu: '#40c8f0', mem: '#dcd0ff', drive: '#6a8ce0', fan: '#90e8e8' }, '#7699fe'],
  't_blueprint': ['Blueprint', { game: '#6fb0ff', gpu: '#2f7bff', cpu: '#b8d4f4', mem: '#7f9cc8', drive: '#8a8cff', fan: '#4fd0ff' }, '#8ec5ff'],
  't_horizon': ['Horizon', { game: '#6f9cff', gpu: '#78dcff', cpu: '#5a6cf0', mem: '#a9c4ff', drive: '#3cbcf0', fan: '#6ae0c0' }, '#88adfe'],
  't_zenith': ['Zenith', { game: '#5c86ff', gpu: '#8ae8ff', cpu: '#4a64ff', mem: '#b8c8ff', drive: '#e0b0ff', fan: '#2ab8ff' }, '#7397fe'],
  't_cobalt': ['Cobalt', { game: '#5a78e8', gpu: '#98d0dc', cpu: '#9cb4f4', mem: '#d8c0f0', drive: '#9a88e0', fan: '#4f9ad8' }, '#7890ea'],
  't_navy': ['Navy', { game: '#7a9ad4', gpu: '#6cc4b4', cpu: '#5cc0f0', mem: '#ece8e0', drive: '#a09ad8', fan: '#78acc8' }, '#8aa4d8'],
  't_midnight': ['Midnight', { game: '#6c94ff', gpu: '#aec4ff', cpu: '#9a7cf8', mem: '#74c0f0', drive: '#5a6cf0', fan: '#b8a0f0' }, '#739fff'],
  't_storm': ['Storm', { game: '#6a8ce8', gpu: '#c4b8ff', cpu: '#3cb0d0', mem: '#b0bccc', drive: '#8a7ee0', fan: '#50b8a0' }, '#7a9cf0'],
  't_arctic': ['Arctic', { game: '#5cc8ff', gpu: '#8fe8f0', cpu: '#a8b4ff', mem: '#c0ecff', drive: '#5ee0c0', fan: '#5f8ce0' }, '#94d3fd'],
  't_slate': ['Slate', { game: '#7aa2d6', gpu: '#5cb8e0', cpu: '#9a94e0', mem: '#c8d8ec', drive: '#5a7ed0', fan: '#8ec8d0' }, '#7aa2d6'],
  't_nebula': ['Nebula', { game: '#c39bff', gpu: '#6d7dff', cpu: '#f28ae0', mem: '#ffc8e8', drive: '#4fb0f0', fan: '#e05aa0' }, '#ab85f4'],
  't_royalviolet': ['Royal Violet', { game: '#7a4bee', gpu: '#c162f4', cpu: '#4d79f3', mem: '#cbbcfc', drive: '#74acfe', fan: '#dd40bb' }, '#835ff2'],
  't_cosmos': ['Cosmos', { game: '#9fa5e3', gpu: '#c68bd3', cpu: '#94c7f1', mem: '#e5f0fc', drive: '#8a70b8', fan: '#6ed6ea' }, '#a5abea'],
  't_byzantium': ['Byzantium', { game: '#d86edd', gpu: '#e3b45a', cpu: '#6f8ee8', mem: '#f5dcf2', drive: '#8f62dc', fan: '#deace9' }, '#cf6bd3'],
  't_purpurite': ['Purpurite', { game: '#bf58fd', gpu: '#fb51bc', cpu: '#806bf6', mem: '#efdcfe', drive: '#e99aeb', fan: '#a3aede' }, '#c671fe'],
  't_aubergine': ['Aubergine', { game: '#c084d0', gpu: '#9468f0', cpu: '#dcc4d8', mem: '#b8a0c0', drive: '#e070b0', fan: '#8c8cc8' }, '#ba7bd2'],
  't_grape': ['Grape', { game: '#b471e9', gpu: '#da4786', cpu: '#737ade', mem: '#dedaf7', drive: '#b63caa', fan: '#a2c1e4' }, '#a67df2'],
  't_plum': ['Plum', { game: '#da76bb', gpu: '#e7809e', cpu: '#839fd1', mem: '#f8dbc4', drive: '#a549a9', fan: '#d2acee' }, '#cb6ab2'],
  't_orchid': ['Orchid', { game: '#cd7feb', gpu: '#f070d0', cpu: '#e8c0f4', mem: '#b090f8', drive: '#9a50d0', fan: '#f0a0c8' }, '#ca7ce8'],
  't_lavender': ['Lavender', { game: '#a19cf0', gpu: '#d9a2ef', cpu: '#5593e6', mem: '#e7e5fb', drive: '#a4ccf3', fan: '#a06dbe' }, '#aea7ed'],
  't_mulberry': ['Mulberry', { game: '#ea609c', gpu: '#f8869a', cpu: '#8d75eb', mem: '#fbdae8', drive: '#ac4abb', fan: '#dcadeb' }, '#df67ae'],
  't_blossom': ['Blossom', { game: '#ed9ec7', gpu: '#a798d1', cpu: '#f5b8a8', mem: '#f7e6f0', drive: '#ac77a9', fan: '#e4d6b9' }, '#df94c3'],
  't_dusk-bloom': ['Dusk Bloom', { game: '#ff7499', gpu: '#a584e7', cpu: '#ff9ccb', mem: '#e9d6f2', drive: '#c25ab3', fan: '#e4adf8' }, '#ff7191'],
  't_flamingo': ['Flamingo', { game: '#ff529e', gpu: '#fa9046', cpu: '#c570d5', mem: '#f8c2bf', drive: '#ff9f85', fan: '#e9b87b' }, '#ff4994'],
  't_rose-inlay': ['Rose Inlay', { game: '#f282b0', gpu: '#eac69e', cpu: '#ae88bc', mem: '#f6e4e0', drive: '#e39179', fan: '#c5596e' }, '#f381b4'],
  't_pink-glass': ['Pink Glass', { game: '#fe77be', gpu: '#ad9be6', cpu: '#ffaaa1', mem: '#f1e8f2', drive: '#fec2d2', fan: '#ca5e7c' }, '#fe76c2'],
  't_fuchsia-night': ['Fuchsia Night', { game: '#eb52d0', gpu: '#9b75ef', cpu: '#ff6192', mem: '#ffc6e6', drive: '#ff9dc9', fan: '#dc95f8' }, '#ed4fd1'],
  't_rose': ['Rose', { game: '#e58d9c', gpu: '#b8a3cd', cpu: '#e39983', mem: '#f4dad6', drive: '#e5c09d', fan: '#aa6888' }, '#df8797'],
  't_pink-line': ['Pink Line', { game: '#f070a0', gpu: '#ffb0d0', cpu: '#c050c0', mem: '#ff9a9a', drive: '#e8a0e8', fan: '#d07890' }, '#e987b2'],
  't_azalea': ['Azalea', { game: '#fe5fb7', gpu: '#a77ed7', cpu: '#ff9b76', mem: '#f6ebf1', drive: '#ffaab1', fan: '#bb57a7' }, '#fe5fb7'],
  't_camellia': ['Camellia', { game: '#ff6692', gpu: '#ce6dc4', cpu: '#fbada3', mem: '#fadfe2', drive: '#f3bc84', fan: '#ca5c86' }, '#ff6692'],
  't_sakura': ['Sakura', { game: '#fb96cd', gpu: '#e86a8a', cpu: '#f8d0e0', mem: '#c07090', drive: '#ffb4a8', fan: '#b080a8' }, '#fcb1cc'],
  't_sunset': ['Sunset', { game: '#ff7eb3', gpu: '#ffa064', cpu: '#b993ff', mem: '#ffd9bd', drive: '#e58cf0', fan: '#ff8f8f' }, '#ff8c42'],
  't_aurora': ['Aurora', { game: '#a98bff', gpu: '#5fe3a1', cpu: '#4fd2e6', mem: '#d4f7ec', drive: '#e08af0', fan: '#7aa8ff' }, '#9d8cff'],
  't_twilight': ['Twilight', { game: '#f2a86a', gpu: '#ef8fa8', cpu: '#8f9fff', mem: '#fbe8cf', drive: '#7fc4e8', fan: '#c98fd0' }, '#f0a060'],
  't_synthwave': ['Synthwave', { game: '#ff4fae', gpu: '#c86bff', cpu: '#2ad4f0', mem: '#e6f0ff', drive: '#ff8a5c', fan: '#6a8cff' }, '#ff4fae'],
  't_tropical': ['Tropical', { game: '#1ad3c1', gpu: '#ffa04a', cpu: '#4cb4ff', mem: '#fbe3c0', drive: '#ff86b4', fan: '#7ed96a' }, '#ffa04a'],
  't_peacock': ['Peacock', { game: '#1cb8c8', gpu: '#e8854a', cpu: '#4d6fff', mem: '#a8f0e0', drive: '#9a5cf0', fan: '#20c070' }, '#9a5cf0'],
  't_inkwell': ['Inkwell', { game: '#9ab5fd', gpu: '#f78cb5', cpu: '#6a7cff', mem: '#ffdbe8', drive: '#c48cf0', fan: '#5ec8e0' }, '#fd90c2'],
  't_neon': ['Neon', { game: '#7aa6ff', gpu: '#ff6aa8', cpu: '#c27cff', mem: '#dce8ff', drive: '#4fd8f0', fan: '#ff9ad8' }, '#93b4fd'],
  't_plasma': ['Plasma', { game: '#9a7cff', gpu: '#ff5aa8', cpu: '#5fa8ff', mem: '#ffb8d8', drive: '#ff8a4a', fan: '#e070f0' }, '#ff5aa0'],
  't_mosaic': ['Mosaic', { game: '#e8a848', gpu: '#4a6cf0', cpu: '#e07a5a', mem: '#f4e6c8', drive: '#40c0c0', fan: '#91acfd' }, '#91acfd'],
  't_vapor': ['Vapor', { game: '#ff8ad8', gpu: '#6ae0ff', cpu: '#b89cff', mem: '#ffd8c8', drive: '#7ff0c8', fan: '#8cb4ff' }, '#ffa9e6'],
  't_prism': ['Prism', { game: '#a8a0ff', gpu: '#ff8a7a', cpu: '#6af0a0', mem: '#8ab0ff', drive: '#ffb070', fan: '#60d8f0' }, '#c0b0ff'],
  't_circuit': ['Circuit', { game: '#10e0f0', gpu: '#a8e010', cpu: '#5a9cff', mem: '#e0eaea', drive: '#f09a5a', fan: '#3fdc7a' }, '#dbec18'],
  't_toxic': ['Toxic', { game: '#8ae020', gpu: '#b8f000', cpu: '#30e0c8', mem: '#e0ffc0', drive: '#6ab020', fan: '#40f070' }, '#a5e212'],
};
function partOf(c) {
  if (!c) return null;
  if (c.pred) return 'fan';   // (a fan's speed from its curve)
  const k = c.key || '';
  if (k === CONN) return 'gpu';
  if (k === NETD || k === NETU) return null;   // (the internet: no part of its own)
  if (XP.plain.has(k)) return null;   // (a build's own readings that are never tinted)
  if (k.startsWith('hwdeck.')) return 'game';
  const r = BYKEY.get(k); if (!r) return null;
  const s = SENS[r.s] ? SENS[r.s].name : '', l = r.label || '';
  if (isPM(r) || /^RTSS\b/.test(s) || /\b(framerate|fps|frame ?time)\b/i.test(l)) return 'game';
  if (r.unit === 'RPM' || /\b(fan|pump)\b/i.test(l)) return 'fan';
  if (/^[di]?GPU\b/.test(s)) return 'gpu';
  if (/^CPU\b/.test(s)) return 'cpu';
  if (/DIMM|^Memory\b|\bSPD\b/i.test(s) || /^System\b/.test(s) && /memory|page file/i.test(l)) return 'mem';
  if (/^(S\.M\.A\.R\.T\.|Drive\b)/.test(s)) return 'drive';   // ("S.M.A.R.T.: ...": no word edge after its dot)
  if (/\b(CPU|Tctl|Tdie|CCD)\b/.test(l)) return 'cpu';   // (the board's CPU readings)
  return null;
}
const TINT = new Map();   // category id: its part's colour ('' grey); emptied when the view is drawn again and when the look changes
const catTint = cat => cat.col || autoTint(cat);
function autoTint(cat) {
  if (TINT.has(cat.id)) return TINT.get(cat.id);
  const n = {}, wait = READ.length === 0; let told = 0;
  for (const cid of cat.cells) { const c = S.L.cells[cid]; const p = partOf(c); if (p) { n[p] = (n[p] || 0) + 1; told++; } }
  let top = null; for (const p in n) if (!top || n[p] > n[top]) top = p;
  const col = top && n[top] * 2 > told ? (PALETTES[S.look.pal] || PALETTES.muted)[1][top] : '';   // (more than half: an even split is a mix)
  if (!wait) TINT.set(cat.id, col);   // (readings not in yet: asked again next time)
  return col;
}
// Spectrum beyond the view (popups, hovers, sessions, warnings): a cell's colour
// (its category's), a reading's (the category of the view's cell that reads it), and a colour with some alpha
const cellTint = cid => { if (S.look.tint !== 'spectrum' || cid == null || !S.L.cells[cid]) return null; const cat = catOf(cid); return cat ? catTint(cat) || null : null; };
const keyTint = key => { if (S.look.tint !== 'spectrum' || !key) return null; for (const id in S.L.cells) if (S.L.cells[id].key === key) { const t = cellTint(id); if (t) return t; } return null; };
// (the game's: HW Deck's own fps cell's, else any cell that reads the game, a PresentMon or RTSS fps)
const gameTint = () => { if (S.look.tint !== 'spectrum') return null; const t = keyTint('hwdeck.0/fps'); if (t) return t; for (const id in S.L.cells) if (partOf(S.L.cells[id]) === 'game') { const c = cellTint(id); if (c) return c; } return null; };
const hexA = (hx, a) => 'rgba(' + parseInt(hx.slice(1, 3), 16) + ',' + parseInt(hx.slice(3, 5), 16) + ',' + parseInt(hx.slice(5, 7), 16) + ',' + a + ')';
// each category's colour as --cc on it (the CSS colours its name and icons with it under Spectrum)
// the popups' graphs: Spectrum draws them in the game's colour (the GPU's and the CPU's for what
// limited it), Accent in the accent and two tones of it; Mono sets nothing, the CSS's greys stay (--gc, --gc-gpu, --gc-cpu)
function paintGc() {
  const L = S.look, d = document.documentElement;
  let v = null;
  if (L.tint === 'spectrum') { const pal = (PALETTES[L.pal] || PALETTES.muted)[1]; v = [gameTint() || pal.game, pal.gpu, pal.cpu]; }
  else if (L.tint === 'accent') { const lt = relLum(L.acc) > 0.65, s = solidOf(L);   // (a light accent: its tones toward the cells, white + white is white)
    v = [L.acc, lt ? mixHex(L.acc, s, 0.25) : mixHex(L.acc, '#ffffff', 0.3), mixHex(L.acc, s, lt ? 0.55 : 0.45)]; if (lt) v.push(mixHex(L.acc, s, 0.4)); }
  const k = v ? v.join() : ''; if (paintGc.k === k) return; paintGc.k = k;
  ['--gc', '--gc-gpu', '--gc-cpu', '--gc-lo'].forEach((n, i) => { if (v && v[i]) d.style.setProperty(n, v[i]); else d.style.removeProperty(n); });   // (--gc-lo: the FPS chart's 1% low, a light accent's only)
}
// (a cell's popup: its range bar's window in the cell's own colour under Spectrum)
function paintMc() { const m = document.getElementById('modal'), t = modalCid != null ? cellTint(modalCid) : null; if (m._mc === t) return; m._mc = t; if (t) m.style.setProperty('--mc', t); else m.style.removeProperty('--mc'); }
function paintTint() {
  const on = S.look.tint === 'spectrum';
  if (!on && !paintTint.was) return;
  paintTint.was = on;
  for (const el of document.querySelectorAll('#view .dcat')) {
    const cat = on ? S.L.cats.find(c => c.id === el.dataset.cat) : null, col = cat ? catTint(cat) : '';
    if (el._cc !== col) { el._cc = col; if (col) el.style.setProperty('--cc', col); else el.style.removeProperty('--cc'); }
  }
}
applyLook();
if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', () => { applyMotion(); if (feed.got) calmSettle(); });
// the view drawn again for the motion, but not under a held cell or handle (it would move away under it, or lose the
// click): when it's let go
