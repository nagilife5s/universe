// ワークシートの問題。問題を選ぶと、その状況（日時・場所・向き）になる
//
//   hide   … 「予想したら確かめる」を押すまで、かくすもの
//            human = 人目線 ／ numbers = 数値 ／ timeBands = 真昼・夕方などのラベル
//            clock = 上の日時と時刻スライダー ／ dirs = 神目線の「あなた」の東西南北
//            track = 星の通り道の線 ／ dayInfo = 時刻バーの日の出・日の入りの時刻
//   time   … 押す前に時刻を動かせるか。'fixed' = 動かせない ／ 'free' = 動かせる
//   cam    … 神目線の見方。'earthTop' = 地球を真上から ／ 'earth' = 地球に寄る
//   marker … 注目する星。atCulmination: true なら「その日時に南中している星」にする
//   step   … 押した後に出す「○時間進める／もどす」ボタン（時間。マイナスはもどす）。
//            { months: 1 } なら暦の1か月（同じ日・同じ時刻）、{ days: 7 } なら日数
//   answer … 押した後に出す、確かめ方や答えの1行
//   mode   … どのモードの問題か（書かなければ日周運動）
//   set    … そのほかの状態（月の位置 moonPhase、金星の位置 venusAngle など）
//   hide の inset … 人目線の下の説明（月や金星の形、南中高度の式）
//   hide の moon  … 神目線の月（月がどこにあるときかを考える問題）
//
// 題名は問題を選ぶ一覧に出る。answer は押すまで出ない。題名・text に答えを書かないこと
//
// ※ 文面は 2026-11 時点のワークシート（04〜06）から拾った下書き。先生の確認待ち
export const PROBLEMS = [
  {
    id: '04-1', sheet: '04 東西南北',
    title: '神目線の時刻と方位 ①',
    text: 'あなたは地球のこの位置にいます。いまは真昼・夕方・真夜中・明け方のどれですか。あなたにとっての東西南北も考えましょう。',
    date: [3, 21], hour: 18, place: 'tokyo', facing: 'S', cam: 'earthTop',
    hide: ['human', 'numbers', 'timeBands', 'clock', 'dirs'], time: 'fixed',
    answer: 'こたえ：夕方（18時）。太陽のある方が西、反対が東、北極のある方が北。',
  },
  {
    id: '04-2', sheet: '04 東西南北',
    title: '神目線の時刻と方位 ②',
    text: 'あなたは地球のこの位置にいます。いまは真昼・夕方・真夜中・明け方のどれですか。あなたにとっての東西南北も考えましょう。',
    date: [3, 21], hour: 6, place: 'tokyo', facing: 'S', cam: 'earthTop',
    hide: ['human', 'numbers', 'timeBands', 'clock', 'dirs'], time: 'fixed',
    answer: 'こたえ：明け方（6時）。太陽のある方が東、反対が西、北極のある方が北。',
  },
  {
    id: '05-1', sheet: '05 太陽の日周運動',
    title: '太陽の方角',
    text: '太陽は、明け方・昼ごろ・夕方には、東西南北のどの方角にありますか。時刻を動かして、神目線から考えましょう。',
    date: [3, 21], hour: 6, place: 'tokyo', facing: 'S', cam: 'earthTop',
    hide: ['human', 'numbers', 'dirs'], time: 'free',
    answer: '時刻を動かして、人目線の太陽を見よう。明け方は東、昼ごろは南、夕方は西。',
  },
  {
    id: '05-2', sheet: '05 太陽の日周運動',
    title: '場所による太陽の動き',
    text: '観測地を変えると、太陽の動きはどう変わりますか。春分の日に南中高度がいちばん大きいのはどこか、予想しましょう。',
    date: [3, 21], hour: 12, place: 'tokyo', facing: 'S', cam: 'earth',
    hide: ['human', 'numbers', 'dayInfo'], time: 'free',
    answer: '観測地を変えて、南中高度をくらべよう。春分の日は赤道がいちばん大きい（90°）。',
  },
  {
    id: '06-1', sheet: '06 星の日周運動',
    title: 'オリオン座の動き',
    text: '夜に南の空をながめたら、オリオン座が見えました。時間がたつと、オリオン座は東と西のどちらへ動きますか。',
    date: [1, 15], hour: 21, place: 'tokyo', facing: 'S', cam: 'earth', track: 'orion',
    hide: ['track', 'numbers'], time: 'fixed', step: 2,
    answer: 'こたえ：東から西へ動く（太陽と同じ向き）。「2時間進める」で確かめよう。',
  },
  {
    id: '06-2', sheet: '06 星の日周運動',
    title: '南中した星の2時間後',
    text: '11月15日21時に南中していた星は、その日の23時にはどこにありますか。方位と高さで考えましょう。',
    date: [11, 15], hour: 21, place: 'tokyo', facing: 'S', cam: 'earth',
    marker: { atCulmination: true, dec: 0, name: '南中していた星' },
    hide: ['track', 'numbers'], time: 'fixed', step: 2,
    answer: 'こたえ：南中の位置から30°西（1時間に15°動く）。「2時間進める」で確かめよう。',
  },
  {
    id: '06-3', sheet: '06 星の日周運動',
    title: '南中した星の2時間前',
    text: '11月15日21時に南中していた星は、同じ日の19時にはどこにあったと考えられますか。方位と高さで考えましょう。',
    date: [11, 15], hour: 21, place: 'tokyo', facing: 'S', cam: 'earth',
    marker: { atCulmination: true, dec: 0, name: '南中していた星' },
    hide: ['track', 'numbers'], time: 'fixed', step: -2,
    answer: 'こたえ：南中の位置から30°東。「2時間もどす」で確かめよう。',
  },
  {
    id: '06-4', sheet: '06 星の日周運動',
    title: '星がしずむまで',
    text: '11月15日21時に南中していた星は、何時間後に西の地平線にしずむと考えられますか。',
    date: [11, 15], hour: 21, place: 'tokyo', facing: 'S', cam: 'earth',
    marker: { atCulmination: true, dec: 0, name: '南中していた星' },
    hide: ['track', 'numbers'], time: 'fixed', step: 2,
    answer: 'こたえ：6時間後。この星（真東からのぼり真西にしずむ星）は、南中から90°動くとしずむ。「2時間進める」で確かめよう。',
  },
  {
    id: '06-5', sheet: '06 星の日周運動',
    title: 'カシオペヤ座の動き',
    text: '12月25日18時に北の空を見ると、北極星とカシオペヤ座が見えました。同じ日の22時には、カシオペヤ座はどの位置に見えますか。',
    date: [12, 25], hour: 18, place: 'tokyo', facing: 'N', cam: 'earth', track: 'cassiopeia',
    hide: ['track', 'numbers'], time: 'fixed', step: 2,
    answer: 'こたえ：北極星を中心に反時計回りに60°動いた位置（4時間で60°）。「2時間進める」を2回押して確かめよう。',
  },
  // ---------- 年周運動 ----------
  {
    id: '07-1', sheet: '07 星の年周運動', mode: 'annual',
    title: '1か月後の星',
    text: '11月1日21時に南中した星を観察しました。1か月後の12月1日21時には、この星はどの位置に見えますか。',
    date: [11, 1], hour: 21, place: 'tokyo', facing: 'S', cam: 'wide',
    marker: { atCulmination: true, dec: 0, name: '南中していた星' },
    hide: ['track', 'numbers'], time: 'fixed', step: { months: 1 },
    answer: 'こたえ：南中の位置から30°西。同じ時刻に見ると、1か月で30°西へ動く（1日に約1°）。「1か月進める」で確かめよう。',
  },
  {
    id: '07-2', sheet: '07 星の年周運動', mode: 'annual',
    title: '同じ場所にもどる日',
    text: '11月1日21時に南中した星が、21時に同じ場所（南中）にもどってくるのは、次はいつですか。',
    date: [11, 1], hour: 21, place: 'tokyo', facing: 'S', cam: 'wide',
    marker: { atCulmination: true, dec: 0, name: '南中していた星' },
    hide: ['track', 'numbers'], time: 'fixed', step: { months: 1 },
    answer: 'こたえ：12か月後（1年後の11月1日）。1か月に30°ずつ西へ動くので、12か月で360°。「1か月進める」を12回押して確かめよう。',
  },
  {
    id: '07-3', sheet: '07 星の年周運動', mode: 'annual',
    title: '黄道十二星座',
    text: '1月の真夜中、南の空に見える黄道十二星座は何ですか。太陽と同じ方向にあって見えない星座も考えましょう。',
    date: [1, 15], hour: 0, place: 'tokyo', facing: 'S', cam: 'wide',
    hide: ['human', 'numbers'], time: 'fixed',
    answer: 'こたえ：真夜中に南の空に見えるのは、ふたご座。太陽と同じ方向の、いて座は見えない。',
  },
  // ---------- 季節の変化 ----------
  {
    id: '08-1', sheet: '08 季節の変化', mode: 'season',
    title: '夏至の南中高度',
    text: '夏至の日、東京（北緯35°）の太陽の南中高度は何度ですか。地軸の傾きは23.4°です。',
    date: [6, 21], hour: 12, place: 'tokyo', facing: 'S', cam: 'all',
    hide: ['human', 'numbers', 'inset'], time: 'fixed',
    answer: 'こたえ：78.4°（90° − 35° ＋ 23.4°）。',
  },
  {
    id: '08-2', sheet: '08 季節の変化', mode: 'season',
    title: '東京とヤクーツク',
    text: '冬至の日、東京（北緯35°）とヤクーツク（北緯62°）では、どちらが南中高度が低く、昼が短いですか。',
    date: [12, 22], hour: 12, place: 'tokyo', facing: 'S', cam: 'all',
    hide: ['human', 'numbers', 'inset', 'dayInfo'], time: 'fixed',
    answer: 'こたえ：ヤクーツク（南中高度4.6°、昼は約4時間43分）。東京は31.6°、約9時間39分。',
  },
  // ---------- 月 ----------
  {
    id: '09-1', sheet: '09 月の満ち欠け', mode: 'moon', set: { moonPhase: 180 },
    title: '月の位置と形 ①',
    text: '月が、地球から見て太陽と反対側にあります。どんな形に見えますか。また、真夜中にはどの方角に見えますか。',
    date: [3, 21], hour: 0, place: 'tokyo', facing: 'S', cam: 'moon',
    hide: ['human', 'numbers', 'inset'], time: 'fixed',
    answer: 'こたえ：満月。真夜中に南の空に見える（夕方に東からのぼり、明け方に西にしずむ）。',
  },
  {
    id: '09-2', sheet: '09 月の満ち欠け', mode: 'moon', set: { moonPhase: 90 },
    title: '月の位置と形 ②',
    text: '月がこの位置にあります。どんな形に見えますか。また、夕方にはどの方角に見えますか。',
    date: [3, 21], hour: 18, place: 'tokyo', facing: 'S', cam: 'moon',
    hide: ['human', 'numbers', 'inset'], time: 'fixed',
    answer: 'こたえ：上弦の月（右半分が光る）。夕方に南の空に見える。',
  },
  {
    id: '10-1', sheet: '10 日食と月食', mode: 'moon', set: { moonPhase: 0, moonNode: 0, eclipse: true },
    title: '日食と月食のならび方',
    text: '日食は、太陽・月・地球がどの順にならんだときに起こりますか。月食はどうですか。月が通り道のどこにあるときか、考えましょう（いま、月はかくしてあります）。',
    date: [3, 21], hour: 12, place: 'tokyo', facing: 'S', cam: 'earth',
    hide: ['human', 'numbers', 'inset', 'moon'], time: 'fixed',
    answer: 'こたえ：日食は 太陽 ― 月 ― 地球（新月のとき）。月食は 太陽 ― 地球 ― 月（満月のとき）。「月食のならび」「ふつうの満月」も押してくらべよう。',
  },
  // ---------- 金星 ----------
  {
    id: '11-1', sheet: '11 金星の見え方', mode: 'venus', set: { venusAngle: 316 },
    title: '金星の形と見える時間',
    text: '金星がこの位置にあります。地球からは、どんな形・大きさに見えますか。いつごろ、どの方角の空に見えますか。',
    date: [3, 21], hour: 18.5, place: 'tokyo', facing: 'W', cam: 'venusTop',
    hide: ['human', 'numbers', 'inset', 'clock'], time: 'fixed',
    answer: 'こたえ：半月の形。夕方の西の空に見える（よいの明星）。地球に近づくほど、大きく細く見える。',
  },
  {
    id: '11-2', sheet: '11 金星の見え方', mode: 'venus', set: { venusAngle: 44 },
    title: '真夜中に見えないわけ',
    text: '金星は、真夜中に見ることができません。なぜですか。金星の位置を動かして考えましょう。',
    date: [3, 21], hour: 5.5, place: 'tokyo', facing: 'E', cam: 'venusTop',
    hide: ['numbers'], time: 'free',
    answer: '金星は地球より内側を回っているので、太陽から約46°より大きくはなれない。神目線で見ると、地球の夜の側（太陽と反対の側）に金星が来ることはない。だから、夕方の西の空か、明け方の東の空にしか見えない。',
  },
];

export function findProblem(id) {
  return PROBLEMS.find((p) => p.id === id) || null;
}
