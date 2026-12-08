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
  aldebaran: { name: 'アルデバラン', ra: 4.599, dec: 16.51, mag: 0.9, color: 0xffa870 },
  capella: { name: 'カペラ', ra: 5.278, dec: 46.0, mag: 0.1, color: 0xffe9a8 },
  pollux: { name: 'ポルックス', ra: 7.755, dec: 28.03, mag: 1.1, color: 0xffc890 },
  castor: { name: 'カストル', ra: 7.577, dec: 31.89, mag: 1.6, color: 0xffffff },
  regulus: { name: 'レグルス', ra: 10.14, dec: 11.97, mag: 1.4, color: 0xdfe8ff },
  spica: { name: 'スピカ', ra: 13.42, dec: -11.16, mag: 1.0, color: 0xbfd4ff },
  arcturus: { name: 'アークトゥルス', ra: 14.261, dec: 19.18, mag: -0.1, color: 0xffb070 },
  vega: { name: 'ベガ', ra: 18.616, dec: 38.78, mag: 0.0, color: 0xdfeaff },
  deneb: { name: 'デネブ', ra: 20.69, dec: 45.28, mag: 1.3, color: 0xffffff },
  altair: { name: 'アルタイル', ra: 19.846, dec: 8.87, mag: 0.8, color: 0xffffff },
  antares: { name: 'アンタレス', ra: 16.49, dec: -26.43, mag: 1.0, color: 0xff7a5c },
  fomalhaut: { name: 'フォーマルハウト', ra: 22.961, dec: -29.62, mag: 1.2, color: 0xffffff },
  // 南の空の星（南半球で見える）
  acrux: { ra: 12.443, dec: -63.1, mag: 0.8, color: 0xbfd4ff },
  mimosa: { ra: 12.795, dec: -59.69, mag: 1.3, color: 0xbfd4ff },
  gacrux: { ra: 12.519, dec: -57.11, mag: 1.6, color: 0xffa870 },
  deltacru: { ra: 12.252, dec: -58.75, mag: 2.8, color: 0xdfe8ff },
  rigilkent: { ra: 14.66, dec: -60.83, mag: -0.3, color: 0xfff0c8 },
  hadar: { ra: 14.064, dec: -60.37, mag: 0.6, color: 0xbfd4ff },
  canopus: { name: 'カノープス', ra: 6.399, dec: -52.7, mag: -0.7, color: 0xfffbe8 },
  achernar: { ra: 1.629, dec: -57.24, mag: 0.5, color: 0xbfd4ff },
};

// ---------- 足した星（黄道十二星座と、季節の星座）----------
// [赤経（時）, 赤緯（度）, 明るさ, 色, 名前]。色：B 青白 / W 白 / Y 黄 / O だいだい / R 赤
const TINT = { B: 0xbfd4ff, W: 0xffffff, Y: 0xfff0c8, O: 0xffc890, R: 0xff9a70 };
const MORE = {
  // おうし座・すばる
  elnath: [5.438, 28.61, 1.7, 'B'], zetatau: [5.627, 21.14, 3.0, 'B'], ain: [4.477, 19.18, 3.5, 'O'],
  gammatau: [4.330, 15.63, 3.7, 'Y'], deltatau: [4.382, 17.54, 3.8, 'Y'], theta2tau: [4.478, 15.87, 3.4, 'W'], lambdatau: [4.011, 12.49, 3.4, 'B'],
  alcyone: [3.791, 24.11, 2.9, 'B', 'すばる'], atlas: [3.819, 24.05, 3.6, 'B'], electra: [3.748, 24.11, 3.7, 'B'],
  maia: [3.763, 24.37, 3.9, 'B'], merope: [3.772, 23.95, 4.2, 'B'], taygeta: [3.753, 24.47, 4.3, 'B'],
  // ぎょしゃ座
  menkalinan: [5.992, 44.95, 1.9, 'W'], thetaaur: [5.995, 37.21, 2.6, 'W'], hassaleh: [4.950, 33.17, 2.7, 'O'], almaaz: [5.033, 43.82, 3.0, 'Y'],
  // ふたご座
  alhena: [6.629, 16.40, 1.9, 'W'], mebsuta: [6.732, 25.13, 3.0, 'Y'], tejat: [6.383, 22.51, 2.9, 'R'], propus: [6.248, 22.51, 3.3, 'R'],
  wasat: [7.335, 21.98, 3.5, 'W'], mekbuda: [7.068, 20.57, 3.8, 'Y'], kappagem: [7.741, 24.40, 3.6, 'Y'],
  // おおいぬ座・こいぬ座
  mirzam: [6.378, -17.96, 2.0, 'B'], wezen: [7.140, -26.39, 1.8, 'Y'], adhara: [6.977, -28.97, 1.5, 'B'],
  aludra: [7.402, -29.30, 2.5, 'B'], omicron2cma: [7.050, -23.83, 3.0, 'B'], gomeisa: [7.453, 8.29, 2.9, 'B'],
  // かに座
  acubens: [8.975, 11.86, 4.3, 'W'], altarf: [8.275, 9.19, 3.5, 'O'], asellusaus: [8.745, 18.15, 3.9, 'O'], asellusbor: [8.721, 21.47, 4.7, 'W'], iotacnc: [8.778, 28.76, 4.0, 'Y'],
  // しし座
  denebola: [11.818, 14.57, 2.1, 'W', 'デネボラ'], algieba: [10.333, 19.84, 2.0, 'O'], zosma: [11.235, 20.52, 2.6, 'W'], chertan: [11.237, 15.43, 3.3, 'W'],
  etaleo: [10.122, 16.76, 3.5, 'W'], adhafera: [10.278, 23.42, 3.4, 'Y'], rasalas: [9.879, 26.01, 3.9, 'O'], epsleo: [9.764, 23.77, 3.0, 'Y'],
  // おとめ座・からす座
  porrima: [12.694, -1.45, 2.7, 'Y'], vindemiatrix: [13.036, 10.96, 2.8, 'Y'], zavijava: [11.845, 1.76, 3.6, 'Y'], auva: [12.927, 3.40, 3.4, 'R'],
  heze: [13.578, -0.60, 3.4, 'W'], zaniah: [12.332, -0.67, 3.9, 'W'],
  gienahcrv: [12.263, -17.54, 2.6, 'B'], kraz: [12.573, -23.40, 2.7, 'Y'], algorab: [12.498, -16.52, 2.9, 'W'], minkar: [12.169, -22.62, 3.0, 'O'],
  // うしかい座・かんむり座
  izar: [14.750, 27.07, 2.4, 'O'], muphrid: [13.911, 18.40, 2.7, 'Y'], seginus: [14.535, 38.31, 3.0, 'W'], nekkar: [15.032, 40.39, 3.5, 'Y'],
  deltaboo: [15.258, 33.31, 3.5, 'Y'], rhoboo: [14.531, 30.37, 3.6, 'O'],
  alphecca: [15.578, 26.71, 2.2, 'W'], betacrb: [15.464, 29.11, 3.7, 'W'], thetacrb: [15.549, 31.36, 4.1, 'B'],
  gammacrb: [15.712, 26.30, 3.8, 'W'], deltacrb: [15.826, 26.07, 4.6, 'Y'], epscrb: [15.960, 26.88, 4.1, 'O'],
  // こぐま座
  kochab: [14.845, 74.16, 2.1, 'O'], pherkad: [15.345, 71.83, 3.0, 'W'], yildun: [17.537, 86.59, 4.4, 'W'],
  epsumi: [16.766, 82.04, 4.2, 'Y'], zetaumi: [15.734, 77.79, 4.3, 'W'], etaumi: [16.292, 75.76, 5.0, 'W'],
  // てんびん座
  zubenelgenubi: [14.848, -16.04, 2.8, 'W'], zubeneschamali: [15.283, -9.38, 2.6, 'B'], gammalib: [15.592, -14.79, 3.9, 'O'], sigmalib: [15.068, -25.28, 3.3, 'R'],
  // さそり座
  graffias: [16.091, -19.81, 2.6, 'B'], dschubba: [16.006, -22.62, 2.3, 'B'], pisco: [15.981, -26.11, 2.9, 'B'], sigmasco: [16.353, -25.59, 2.9, 'B'],
  tausco: [16.598, -28.22, 2.8, 'B'], epssco: [16.836, -34.29, 2.3, 'O'], musco: [16.864, -38.05, 3.0, 'B'], zetasco: [16.910, -42.36, 3.6, 'O'],
  etasco: [17.203, -43.24, 3.3, 'Y'], sargas: [17.622, -43.00, 1.9, 'Y'], iotasco: [17.793, -40.13, 3.0, 'Y'], kappasco: [17.708, -39.03, 2.4, 'B'],
  shaula: [17.560, -37.10, 1.6, 'B'], lesath: [17.513, -37.30, 2.7, 'B'],
  // いて座
  kausaustralis: [18.403, -34.38, 1.8, 'B'], nunki: [18.921, -26.30, 2.0, 'B'], ascella: [19.044, -29.88, 2.6, 'W'], kausmedia: [18.350, -29.83, 2.7, 'O'],
  kausborealis: [18.466, -25.42, 2.8, 'O'], alnasl: [18.097, -30.42, 3.0, 'O'], phisgr: [18.761, -26.99, 3.2, 'B'], tausgr: [19.116, -27.67, 3.3, 'O'],
  // やぎ座
  algedi: [20.301, -12.54, 3.6, 'Y'], dabih: [20.350, -14.78, 3.1, 'Y'], denebalgedi: [21.784, -16.13, 2.9, 'W'], nashira: [21.668, -16.66, 3.7, 'W'],
  zetacap: [21.444, -22.41, 3.7, 'Y'], omegacap: [20.864, -26.92, 4.1, 'O'], psicap: [20.768, -25.27, 4.1, 'Y'], thetacap: [21.099, -17.23, 4.1, 'W'],
  // みずがめ座
  sadalsuud: [21.526, -5.57, 2.9, 'Y'], sadalmelik: [22.096, -0.32, 3.0, 'Y'], skat: [22.911, -15.82, 3.3, 'W'], sadachbia: [22.361, -1.39, 3.8, 'W'],
  zetaaqr: [22.480, -0.02, 3.7, 'Y'], etaaqr: [22.589, -0.12, 4.0, 'B'], lambdaaqr: [22.877, -7.58, 3.7, 'R'], albali: [20.795, -9.50, 3.8, 'W'], thetaaqr: [22.281, -7.78, 4.2, 'Y'],
  // うお座
  alrescha: [2.034, 2.76, 3.8, 'W'], etapsc: [1.525, 15.35, 3.6, 'Y'], omicronpsc: [1.757, 9.16, 4.3, 'Y'], epspsc: [1.049, 7.89, 4.3, 'Y'], deltapsc: [0.811, 7.59, 4.4, 'O'],
  omegapsc: [23.988, 6.86, 4.0, 'Y'], iotapsc: [23.666, 5.63, 4.1, 'Y'], thetapsc: [23.466, 6.38, 4.3, 'O'], gammapsc: [23.286, 3.28, 3.7, 'Y'], lambdapsc: [23.700, 1.78, 4.5, 'W'],
  // おひつじ座
  hamal: [2.120, 23.46, 2.0, 'O'], sheratan: [1.911, 20.81, 2.6, 'W'], mesarthim: [1.892, 19.29, 3.9, 'W'], ari41: [2.833, 27.26, 3.6, 'B'],
  // こと座・はくちょう座・わし座
  sheliak: [18.835, 33.36, 3.5, 'W'], sulafat: [18.982, 32.69, 3.2, 'B'], deltalyr: [18.908, 36.90, 4.3, 'R'], zetalyr: [18.746, 37.61, 4.3, 'W'],
  sadr: [20.370, 40.26, 2.2, 'Y'], albireo: [19.512, 27.96, 3.1, 'O'], gienahcyg: [20.770, 33.97, 2.5, 'O'], deltacyg: [19.750, 45.13, 2.9, 'B'], etacyg: [19.938, 35.08, 3.9, 'O'],
  tarazed: [19.771, 10.61, 2.7, 'O'], alshain: [19.922, 6.41, 3.7, 'Y'], deltaaql: [19.425, 3.11, 3.4, 'W'], zetaaql: [19.090, 13.86, 3.0, 'W'],
  lambdaaql: [19.104, -4.88, 3.4, 'B'], thetaaql: [20.188, -0.82, 3.2, 'B'],
  // ペガスス座・アンドロメダ座・ペルセウス座
  markab: [23.079, 15.21, 2.5, 'W'], scheat: [23.063, 28.08, 2.4, 'R'], algenib: [0.221, 15.18, 2.8, 'B'], alpheratz: [0.140, 29.09, 2.1, 'B'],
  enif: [21.736, 9.88, 2.4, 'O'], homam: [22.691, 10.83, 3.4, 'B'], biham: [22.170, 6.20, 3.5, 'W'], matar: [22.717, 30.22, 2.9, 'Y'],
  mupeg: [22.833, 24.60, 3.5, 'Y'], lambdapeg: [22.775, 23.57, 3.9, 'Y'], iotapeg: [22.117, 25.35, 3.8, 'Y'],
  deltaand: [0.655, 30.86, 3.3, 'O'], mirach: [1.162, 35.62, 2.1, 'R'], almach: [2.065, 42.33, 2.1, 'O'], muand: [0.946, 38.50, 3.9, 'W'],
  mirfak: [3.405, 49.86, 1.8, 'Y'], algol: [3.136, 40.96, 2.1, 'B'], gammaper: [3.080, 53.51, 2.9, 'Y'], deltaper: [3.715, 47.79, 3.0, 'B'],
  epsper: [3.964, 40.01, 2.9, 'B'], zetaper: [3.902, 31.88, 2.9, 'B'],
  // 線でつながない、明るい星
  alphard: [9.460, -8.66, 2.0, 'O'], rasalhague: [17.582, 12.56, 2.1, 'W'], diphda: [0.727, -17.99, 2.0, 'O'], menkar: [3.038, 4.09, 2.5, 'R'],
  eltanin: [17.943, 51.49, 2.2, 'O'], alderamin: [21.310, 62.59, 2.4, 'W'], kornephoros: [16.504, 21.49, 2.8, 'Y'], zetaher: [16.688, 31.60, 2.8, 'Y'],
  sabik: [17.173, -15.72, 2.4, 'W'], corcaroli: [12.934, 38.32, 2.9, 'W'], alnair: [22.137, -46.96, 1.7, 'B'], peacock: [20.427, -56.74, 1.9, 'B'],
  regor: [8.158, -47.34, 1.8, 'B'], naos: [8.060, -40.00, 2.2, 'B'], alsuhail: [9.133, -43.43, 2.2, 'O'], avior: [8.375, -59.51, 1.9, 'O'],
  miaplacidus: [9.220, -69.72, 1.7, 'W'], menkent: [14.111, -36.37, 2.1, 'O'], atria: [16.811, -69.03, 1.9, 'O'],
};
for (const key in MORE) {
  const [ra, dec, mag, tint, name] = MORE[key];
  STARS[key] = { ra, dec, mag, color: TINT[tint] };
  if (name) STARS[key].name = name;
}

// 星座（線でつなぐ星の組）。key は「通り道」を描くときの代表の星
//   rank   … 名前を出す順（1 = 有名で明るい、2 = ふつう、3 = 暗い星座・大三角）。札が重なるときは、数字の小さい方を残す
//   zodiac … 黄道十二星座の番号（astro.js の ZODIAC と同じ。0 = いて座）
//   far    … 神目線でも名前を出す
//   thin   … 星座ではなく、星をむすんだ目じるし（うすい線）
//   faint  … 暗い星の多い星座。線をうすく、4等より暗い星を小さくかく（北斗七星とまちがえないように。こぐま座）
const chain = (...keys) => keys.slice(1).map((k, i) => [keys[i], k]);
export const CONSTELLATIONS = {
  orion: {
    name: 'オリオン座', key: 'alnilam', label: 'meissa', track: 'orion', rank: 1, far: true,
    lines: [['betelgeuse', 'bellatrix'], ['betelgeuse', 'alnitak'], ['bellatrix', 'mintaka'], ['alnitak', 'alnilam'],
      ['alnilam', 'mintaka'], ['alnitak', 'saiph'], ['mintaka', 'rigel'], ['saiph', 'rigel'], ['meissa', 'betelgeuse'], ['meissa', 'bellatrix']],
  },
  cassiopeia: { name: 'カシオペヤ座', key: 'navi', label: 'segin', track: 'cassiopeia', rank: 1, far: true, lines: chain('caph', 'schedar', 'navi', 'ruchbah', 'segin') },
  dipper: {
    name: '北斗七星（おおぐま座）', key: 'megrez', label: 'dubhe', track: 'dipper', rank: 1, far: true,
    lines: [...chain('dubhe', 'merak', 'phecda', 'megrez', 'dubhe'), ...chain('megrez', 'alioth', 'mizar', 'alkaid')],
  },
  ursaminor: { name: 'こぐま座', key: 'kochab', rank: 2, faint: true, lines: [...chain('polaris', 'yildun', 'epsumi', 'zetaumi', 'kochab', 'pherkad', 'etaumi', 'zetaumi')] },
  crux: { name: 'みなみじゅうじ座', key: 'acrux', label: 'gacrux', track: 'crux', rank: 2, far: true, lines: [['gacrux', 'acrux'], ['mimosa', 'deltacru']] },
  // --- 黄道十二星座 ---
  sagittarius: {
    name: 'いて座', key: 'nunki', zodiac: 0, rank: 2,
    lines: [...chain('alnasl', 'kausmedia', 'kausaustralis', 'ascella', 'tausgr', 'nunki', 'phisgr', 'kausmedia', 'kausborealis', 'phisgr', 'ascella'), ['alnasl', 'kausaustralis']],
  },
  capricornus: { name: 'やぎ座', key: 'dabih', zodiac: 1, rank: 2, lines: chain('algedi', 'dabih', 'psicap', 'omegacap', 'zetacap', 'denebalgedi', 'nashira', 'thetacap', 'dabih') },
  aquarius: {
    name: 'みずがめ座', key: 'sadalmelik', zodiac: 2, rank: 2,
    lines: [...chain('albali', 'sadalsuud', 'sadalmelik', 'sadachbia', 'zetaaqr', 'etaaqr'), ...chain('sadalmelik', 'thetaaqr', 'lambdaaqr', 'skat')],
  },
  pisces: {
    name: 'うお座', key: 'alrescha', zodiac: 3, rank: 3,
    lines: [...chain('etapsc', 'omicronpsc', 'alrescha', 'epspsc', 'deltapsc', 'omegapsc', 'iotapsc', 'thetapsc', 'gammapsc', 'lambdapsc', 'iotapsc')],
  },
  aries: { name: 'おひつじ座', key: 'hamal', zodiac: 4, rank: 2, lines: chain('ari41', 'hamal', 'sheratan', 'mesarthim') },
  taurus: {
    name: 'おうし座', key: 'aldebaran', zodiac: 5, rank: 1,
    lines: [...chain('zetatau', 'aldebaran', 'theta2tau', 'gammatau', 'deltatau', 'ain', 'elnath'), ['gammatau', 'lambdatau']],
  },
  gemini: {
    name: 'ふたご座', key: 'pollux', zodiac: 6, rank: 1,
    lines: [...chain('castor', 'mebsuta', 'tejat', 'propus'), ...chain('pollux', 'wasat', 'mekbuda', 'alhena'), ['castor', 'pollux'], ['pollux', 'kappagem']],
  },
  cancer: { name: 'かに座', key: 'asellusaus', zodiac: 7, rank: 3, lines: [...chain('iotacnc', 'asellusbor', 'asellusaus', 'acubens'), ['asellusaus', 'altarf']] },
  leo: {
    name: 'しし座', key: 'regulus', zodiac: 8, rank: 1,
    lines: [...chain('regulus', 'etaleo', 'algieba', 'adhafera', 'rasalas', 'epsleo'), ...chain('algieba', 'zosma', 'denebola', 'chertan', 'regulus'), ['zosma', 'chertan']],
  },
  virgo: {
    name: 'おとめ座', key: 'spica', zodiac: 9, rank: 2,
    lines: [...chain('zavijava', 'zaniah', 'porrima', 'spica'), ...chain('porrima', 'auva', 'vindemiatrix'), ...chain('auva', 'heze', 'spica')],
  },
  libra: { name: 'てんびん座', key: 'zubenelgenubi', zodiac: 10, rank: 2, lines: [...chain('zubenelgenubi', 'zubeneschamali', 'gammalib', 'zubenelgenubi'), ['zubenelgenubi', 'sigmalib']] },
  scorpius: {
    name: 'さそり座', key: 'antares', zodiac: 11, rank: 1,
    lines: [['graffias', 'dschubba'], ['dschubba', 'pisco'],
      ...chain('dschubba', 'sigmasco', 'antares', 'tausco', 'epssco', 'musco', 'zetasco', 'etasco', 'sargas', 'iotasco', 'kappasco', 'shaula', 'lesath')],
  },
  // --- 季節の星座 ---
  auriga: { name: 'ぎょしゃ座', key: 'capella', rank: 2, lines: chain('capella', 'menkalinan', 'thetaaur', 'elnath', 'hassaleh', 'almaaz', 'capella') },
  canismajor: { name: 'おおいぬ座', key: 'sirius', rank: 1, lines: [['sirius', 'mirzam'], ...chain('sirius', 'omicron2cma', 'wezen', 'adhara'), ['wezen', 'aludra']] },
  canisminor: { name: 'こいぬ座', key: 'procyon', rank: 2, lines: [['procyon', 'gomeisa']] },
  bootes: { name: 'うしかい座', key: 'arcturus', rank: 2, lines: [['arcturus', 'muphrid'], ...chain('arcturus', 'izar', 'deltaboo', 'nekkar', 'seginus', 'rhoboo', 'arcturus')] },
  coronaborealis: { name: 'かんむり座', key: 'alphecca', rank: 3, lines: chain('thetacrb', 'betacrb', 'alphecca', 'gammacrb', 'deltacrb', 'epscrb') },
  corvus: { name: 'からす座', key: 'gienahcrv', rank: 3, lines: chain('gienahcrv', 'algorab', 'kraz', 'minkar', 'gienahcrv') },
  lyra: { name: 'こと座', key: 'vega', rank: 1, lines: chain('vega', 'zetalyr', 'sheliak', 'sulafat', 'deltalyr', 'zetalyr') },
  cygnus: { name: 'はくちょう座', key: 'deneb', rank: 1, lines: [...chain('deneb', 'sadr', 'etacyg', 'albireo'), ['sadr', 'gienahcyg'], ['sadr', 'deltacyg']] },
  aquila: { name: 'わし座', key: 'altair', rank: 1, lines: [['tarazed', 'altair'], ['altair', 'alshain'], ...chain('zetaaql', 'deltaaql', 'lambdaaql'), ['altair', 'deltaaql'], ['deltaaql', 'thetaaql']] },
  pegasus: {
    name: 'ペガスス座', key: 'markab', rank: 1,
    lines: [...chain('markab', 'scheat', 'alpheratz', 'algenib', 'markab'), ...chain('markab', 'homam', 'biham', 'enif'), ['scheat', 'matar'], ...chain('scheat', 'mupeg', 'lambdapeg', 'iotapeg')],
  },
  andromeda: { name: 'アンドロメダ座', key: 'mirach', rank: 2, lines: [...chain('alpheratz', 'deltaand', 'mirach', 'almach'), ['mirach', 'muand']] },
  perseus: { name: 'ペルセウス座', key: 'mirfak', rank: 2, lines: [...chain('gammaper', 'mirfak', 'deltaper', 'epsper', 'zetaper'), ['mirfak', 'algol']] },
  // --- 星をむすんだ目じるし ---
  winter: { name: '冬の大三角', key: 'procyon', label: null, thin: true, rank: 3, lines: chain('betelgeuse', 'sirius', 'procyon', 'betelgeuse') },
  spring: { name: '春の大三角', key: 'arcturus', thin: true, rank: 3, lines: chain('arcturus', 'spica', 'denebola', 'arcturus') },
  summer: { name: '夏の大三角', key: 'vega', label: 'deneb', thin: true, rank: 3, far: true, lines: chain('vega', 'deneb', 'altair', 'vega') },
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

// ---------- 計算（画面を使わない）----------
const RAD = Math.PI / 180;
/** 赤経（度）・赤緯 → 赤道座標の単位ベクトル [x, y, z]（z が天の北極） */
export function eqVec(raDeg, dec) {
  const c = Math.cos(dec * RAD);
  return [c * Math.cos(raDeg * RAD), c * Math.sin(raDeg * RAD), Math.sin(dec * RAD)];
}
/** 2つの星の間の角度（度） */
export function starAngle(a, b) {
  const p = eqVec(STARS[a].ra * 15, STARS[a].dec), q = eqVec(STARS[b].ra * 15, STARS[b].dec);
  return Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]))) / RAD;
}
/** 星座に入っている星（重なりなし） */
export function starsOf(con) {
  return [...new Set(con.lines.flat())];
}
/** 星座のまん中（赤経は度）と、まん中からいちばん遠い星までの角度 */
export function constellationCenter(con) {
  const keys = starsOf(con);
  const sum = [0, 0, 0];
  const vecs = keys.map((k) => eqVec(STARS[k].ra * 15, STARS[k].dec));
  for (const v of vecs) for (let i = 0; i < 3; i++) sum[i] += v[i];
  const len = Math.hypot(sum[0], sum[1], sum[2]);
  const c = sum.map((x) => x / len);
  let radius = 0;
  for (const v of vecs) radius = Math.max(radius, Math.acos(Math.min(1, v[0] * c[0] + v[1] * c[1] + v[2] * c[2])) / RAD);
  return { ra: ((Math.atan2(c[1], c[0]) / RAD) + 360) % 360, dec: Math.asin(c[2]) / RAD, radius, vec: c };
}

// 天の川（銀河面）の向き
const GAL_POLE = eqVec(192.86, 27.13); // 銀河の北極
const GAL_CENTER = eqVec(266.4, -28.94); // 銀河の中心（いて座の方向）
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const GAL_SIDE = cross(GAL_POLE, GAL_CENTER);
const galPoint = (lonDeg, latDeg) => {
  const l = lonDeg * RAD, b = latDeg * RAD;
  const v = [0, 1, 2].map((i) => Math.cos(b) * (Math.cos(l) * GAL_CENTER[i] + Math.sin(l) * GAL_SIDE[i]) + Math.sin(b) * GAL_POLE[i]);
  const len = Math.hypot(v[0], v[1], v[2]);
  return v.map((x) => x / len);
};

/**
 * 名前のない暗い星（乱数で作る。何度作っても同じ）。空ぜんたいに散らし、天の川の帯には多く集める。
 * @returns {{v:number[], b:number, tint:number, glow?:boolean}[]} v は赤道座標の単位ベクトル、b は明るさ（0〜1）。
 *   glow は、天の川のぼんやりした光（大きくてうすい点）
 */
export function faintStars(nSky = 620, nBand = 520, nGlow = 130) {
  let seed = 20261130;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73; // 標準偏差 およそ1
  const tints = [0xbfd4ff, 0xe6eeff, 0xffffff, 0xfff0c8, 0xffd0a0];
  const out = [];
  for (let i = 0; i < nSky; i++) {
    const z = rnd() * 2 - 1, t = rnd() * 360;
    const c = Math.sqrt(1 - z * z);
    out.push({ v: [c * Math.cos(t * RAD), c * Math.sin(t * RAD), z], b: 0.3 + 0.7 * Math.pow(rnd(), 2.5), tint: tints[Math.floor(rnd() * 5)] });
  }
  // 銀河の中心（いて座）の側ほど多い
  const bandLon = () => (rnd() < 0.45 ? gauss() * 55 : rnd() * 360);
  for (let i = 0; i < nBand; i++) {
    out.push({ v: galPoint(bandLon(), gauss() * 6), b: 0.25 + 0.5 * Math.pow(rnd(), 2), tint: tints[Math.floor(rnd() * 5)] });
  }
  for (let i = 0; i < nGlow; i++) {
    const lon = bandLon();
    const near = Math.max(0, Math.cos((lon * RAD) / 2)); // 中心に近いほど明るい
    out.push({ v: galPoint(lon, gauss() * 3.5), b: 0.5 + 0.5 * near * near, tint: 0xcfd8ff, glow: true });
  }
  return out;
}

/** うすくかく星座（faint）の中の、4等より暗い星。点を小さくする */
export const SMALL_STARS = new Set(
  Object.values(CONSTELLATIONS).filter((c) => c.faint).flatMap((c) => c.lines.flat()).filter((k) => STARS[k] && STARS[k].mag >= 4)
);
