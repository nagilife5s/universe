// ワークシートの問題。問題を選ぶと、その状況（日時・場所・向き）になる
//
//   hide   … 「予想したら確かめる」を押すまで、かくすもの
//            human = 人目線 ／ numbers = 数値 ／ timeBands = 真昼・夕方などのラベル
//            clock = 上の日時と時刻スライダー ／ dirs = 神目線の「あなた」の東西南北
//            track = 星の通り道の線 ／ dayInfo = 時刻バーの日の出・日の入りの時刻
//   time   … 押す前に時刻を動かせるか。'fixed' = 動かせない ／ 'free' = 動かせる
//   cam    … 神目線の見方。'earthTop' = 地球を真上から ／ 'earth' = 地球に寄る
//   marker … 注目する星。atCulmination: true なら「その日時に南中している星」にする
//   step   … 押した後に出す「○時間進める／もどす」ボタン（時間。マイナスはもどす）
//   answer … 押した後に出す、確かめ方や答えの1行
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
    answer: '「2時間進める」を押そう。星は東から西へ動く（太陽と同じ向き）。',
  },
  {
    id: '06-2', sheet: '06 星の日周運動',
    title: '南中した星の2時間後',
    text: '11月15日21時に南中していた星は、その日の23時にはどこにありますか。方位と高さで考えましょう。',
    date: [11, 15], hour: 21, place: 'tokyo', facing: 'S', cam: 'earth',
    marker: { atCulmination: true, dec: 0, name: '南中していた星' },
    hide: ['track', 'numbers'], time: 'fixed', step: 2,
    answer: '「2時間進める」を押そう。2時間で30°西へ動く（1時間に15°）。',
  },
  {
    id: '06-3', sheet: '06 星の日周運動',
    title: '南中した星の2時間前',
    text: '11月15日21時に南中していた星は、同じ日の19時にはどこにあったと考えられますか。方位と高さで考えましょう。',
    date: [11, 15], hour: 21, place: 'tokyo', facing: 'S', cam: 'earth',
    marker: { atCulmination: true, dec: 0, name: '南中していた星' },
    hide: ['track', 'numbers'], time: 'fixed', step: -2,
    answer: '「2時間もどす」を押そう。2時間前は、30°東にあった。',
  },
  {
    id: '06-4', sheet: '06 星の日周運動',
    title: '星がしずむまで',
    text: '11月15日21時に南中していた星は、何時間後に西の地平線にしずむと考えられますか。',
    date: [11, 15], hour: 21, place: 'tokyo', facing: 'S', cam: 'earth',
    marker: { atCulmination: true, dec: 0, name: '南中していた星' },
    hide: ['track', 'numbers'], time: 'fixed', step: 2,
    answer: '星がしずむまで進めよう。この星（真東からのぼり真西にしずむ星）は、南中から90°動く6時間後にしずむ。',
  },
  {
    id: '06-5', sheet: '06 星の日周運動',
    title: 'カシオペヤ座の動き',
    text: '12月25日18時に北の空を見ると、北極星とカシオペヤ座が見えました。同じ日の22時には、カシオペヤ座はどの位置に見えますか。',
    date: [12, 25], hour: 18, place: 'tokyo', facing: 'N', cam: 'earth', track: 'cassiopeia',
    hide: ['track', 'numbers'], time: 'fixed', step: 2,
    answer: '「2時間進める」を2回押そう。北極星を中心に反時計回りに、4時間で60°動く。',
  },
];

export function findProblem(id) {
  return PROBLEMS.find((p) => p.id === id) || null;
}
