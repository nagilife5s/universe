// 明るい星と星座の線。赤経は「時」、赤緯は「度」（おおよその値）。mag は明るさ（小さいほど明るい）
export const STARS = {
  // オリオン座
  betelgeuse: { name: 'ベテルギウス', ra: 5.919, dec: 7.41, mag: 0.5, color: 0xff8a5c, labelUp: 5 },
  rigel: { name: 'リゲル', ra: 5.242, dec: -8.2, mag: 0.1, color: 0xbfd4ff, labelUp: -5 },
  bellatrix: { ra: 5.419, dec: 6.35, mag: 1.6, color: 0xcfdcff },
  saiph: { ra: 5.796, dec: -9.67, mag: 2.1, color: 0xcfdcff },
  alnitak: { ra: 5.679, dec: -1.94, mag: 1.8, color: 0xdfe8ff },
  alnilam: { ra: 5.604, dec: -1.2, mag: 1.7, color: 0xdfe8ff },
  mintaka: { ra: 5.533, dec: -0.3, mag: 2.2, color: 0xdfe8ff },
  meissa: { ra: 5.585, dec: 9.93, mag: 3.4, color: 0xdfe8ff },
  // カシオペヤ座
  caph: { ra: 0.153, dec: 59.15, mag: 2.3, color: 0xffffff },
  schedar: { ra: 0.675, dec: 56.54, mag: 2.2, color: 0xffd9a8 },
  navi: { ra: 0.945, dec: 60.72, mag: 2.2, color: 0xdfe8ff },
  ruchbah: { ra: 1.43, dec: 60.24, mag: 2.7, color: 0xffffff },
  segin: { ra: 1.907, dec: 63.67, mag: 3.4, color: 0xdfe8ff },
  // 北極星
  polaris: { name: '北極星', ra: 2.53, dec: 89.26, mag: 2.0, color: 0xfff4d6 },
  // 北斗七星
  dubhe: { ra: 11.062, dec: 61.75, mag: 1.8, color: 0xffd9a8 },
  merak: { ra: 11.031, dec: 56.38, mag: 2.4, color: 0xffffff },
  phecda: { ra: 11.897, dec: 53.69, mag: 2.4, color: 0xffffff },
  megrez: { ra: 12.257, dec: 57.03, mag: 3.3, color: 0xffffff },
  alioth: { ra: 12.9, dec: 55.96, mag: 1.8, color: 0xffffff },
  mizar: { ra: 13.399, dec: 54.93, mag: 2.2, color: 0xffffff },
  alkaid: { ra: 13.792, dec: 49.31, mag: 1.9, color: 0xdfe8ff },
  // そのほかの明るい星
  sirius: { name: 'シリウス', ra: 6.752, dec: -16.72, mag: -1.5, color: 0xdfeaff },
  procyon: { name: 'プロキオン', ra: 7.655, dec: 5.22, mag: 0.4, color: 0xfff6dc },
  aldebaran: { ra: 4.599, dec: 16.51, mag: 0.9, color: 0xffa870 },
  capella: { ra: 5.278, dec: 46.0, mag: 0.1, color: 0xffe9a8 },
  pollux: { ra: 7.755, dec: 28.03, mag: 1.1, color: 0xffc890 },
  castor: { ra: 7.577, dec: 31.89, mag: 1.6, color: 0xffffff },
  regulus: { ra: 10.14, dec: 11.97, mag: 1.4, color: 0xdfe8ff },
  spica: { ra: 13.42, dec: -11.16, mag: 1.0, color: 0xbfd4ff },
  arcturus: { ra: 14.261, dec: 19.18, mag: -0.1, color: 0xffb070 },
  vega: { name: 'ベガ', ra: 18.616, dec: 38.78, mag: 0.0, color: 0xdfeaff },
  deneb: { name: 'デネブ', ra: 20.69, dec: 45.28, mag: 1.3, color: 0xffffff },
  altair: { name: 'アルタイル', ra: 19.846, dec: 8.87, mag: 0.8, color: 0xffffff },
  antares: { ra: 16.49, dec: -26.43, mag: 1.0, color: 0xff7a5c },
  fomalhaut: { ra: 22.961, dec: -29.62, mag: 1.2, color: 0xffffff },
  // 南の空の星（南半球で見える）
  acrux: { ra: 12.443, dec: -63.1, mag: 0.8, color: 0xbfd4ff },
  mimosa: { ra: 12.795, dec: -59.69, mag: 1.3, color: 0xbfd4ff },
  gacrux: { ra: 12.519, dec: -57.11, mag: 1.6, color: 0xffa870 },
  deltacru: { ra: 12.252, dec: -58.75, mag: 2.8, color: 0xdfe8ff },
  rigilkent: { ra: 14.66, dec: -60.83, mag: -0.3, color: 0xfff0c8 },
  hadar: { ra: 14.064, dec: -60.37, mag: 0.6, color: 0xbfd4ff },
  canopus: { ra: 6.399, dec: -52.7, mag: -0.7, color: 0xfffbe8 },
  achernar: { ra: 1.629, dec: -57.24, mag: 0.5, color: 0xbfd4ff },
};

// 星座（線でつなぐ星の組）。key は「通り道」を描くときの代表の星
export const CONSTELLATIONS = {
  orion: {
    name: 'オリオン座', key: 'alnilam', label: 'meissa', track: 'orion',
    lines: [['betelgeuse', 'bellatrix'], ['betelgeuse', 'alnitak'], ['bellatrix', 'mintaka'], ['alnitak', 'alnilam'],
      ['alnilam', 'mintaka'], ['alnitak', 'saiph'], ['mintaka', 'rigel'], ['saiph', 'rigel'], ['meissa', 'betelgeuse'], ['meissa', 'bellatrix']],
  },
  cassiopeia: {
    name: 'カシオペヤ座', key: 'navi', label: 'segin', track: 'cassiopeia',
    lines: [['caph', 'schedar'], ['schedar', 'navi'], ['navi', 'ruchbah'], ['ruchbah', 'segin']],
  },
  dipper: {
    name: '北斗七星', key: 'megrez', label: 'dubhe', track: 'dipper',
    lines: [['dubhe', 'merak'], ['merak', 'phecda'], ['phecda', 'megrez'], ['megrez', 'dubhe'], ['megrez', 'alioth'], ['alioth', 'mizar'], ['mizar', 'alkaid']],
  },
  crux: {
    name: 'みなみじゅうじ座', key: 'acrux', label: 'gacrux', track: 'crux',
    lines: [['gacrux', 'acrux'], ['mimosa', 'deltacru']],
  },
  winter: {
    name: '冬の大三角', key: 'procyon', label: null, thin: true,
    lines: [['betelgeuse', 'sirius'], ['sirius', 'procyon'], ['procyon', 'betelgeuse']],
  },
  summer: {
    name: '夏の大三角', key: 'vega', label: 'deneb', thin: true,
    lines: [['vega', 'deneb'], ['deneb', 'altair'], ['altair', 'vega']],
  },
};

// 「星の通り道」で選べるもの
export const TRACKS = {
  none: { name: '通り道なし' },
  orion: { name: 'オリオン座', star: 'alnilam' },
  cassiopeia: { name: 'カシオペヤ座', star: 'navi' },
  dipper: { name: '北斗七星', star: 'megrez' },
  polaris: { name: '北極星', star: 'polaris' },
  crux: { name: 'みなみじゅうじ座', star: 'acrux' },
};
