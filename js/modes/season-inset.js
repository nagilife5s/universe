// 季節の変化の「説明の枠」の中身（南中高度の式・光の当たり方・2地点の比べ）。
// 画面を使わない計算と文字だけ（テストできるように分けてある）
import { PLACES } from '../state.js?v=0.11.1';
import * as A from '../astro.js?v=0.11.1';

const hm = (hours) => {
  const mins = Math.round(hours * 60);
  return '約' + Math.floor(mins / 60) + '時間' + (mins % 60) + '分';
};

/** いちばん上の1行：南中高度の式。南半球・赤道・北極では言い方を変える */
export function seasonFormula(d) {
  const culm = d.culm.alt;
  const lat = d.lat;
  if (culm <= 0) return '南中高度 ―（太陽がのぼらない）';
  if (Math.abs(lat) > 89.5) return '太陽の高さ ＝ <b>' + culm.toFixed(1) + '°</b>（1日じゅう、ほぼ同じ高さ）';
  if (d.culm.side === 'Z') return '太陽は天頂（真上）を通る：高度 <b>90°</b>';
  if (d.culm.side === 'N') return '太陽は北の空でいちばん高くなる：高度 <b>' + culm.toFixed(1) + '°</b>';
  if (lat > 0) {
    const term = Math.abs(d.dec) < 0.05 ? '' : (d.dec > 0 ? ' ＋ ' : ' − ') + Math.abs(d.dec).toFixed(1) + '°';
    return '南中高度 ＝ 90° − ' + lat + '°' + term + ' ＝ <b>' + culm.toFixed(1) + '°</b>';
  }
  return '南中高度 ＝ <b>' + culm.toFixed(1) + '°</b>';
}

export function seasonInset(st, d) {
  return {
    key: [d.lat, d.dec.toFixed(3), st.place].join('|'),
    html: () => {
      const culm = d.culm.alt;
      // 光の当たり方：同じ太さの光が、地面でどれだけ広がるか
      let light = '<p>一日じゅう太陽が出ないので、光が当たらない</p>';
      if (culm > 0.5) {
        const spread = A.insolation(culm).areaRatio;
        const foot = Math.min(196, 40 * spread);
        const a = culm * (Math.PI / 180);
        const dx = Math.cos(a) * 70, dy = Math.sin(a) * 70;
        const x0 = 110 - foot / 2;
        light = '<svg viewBox="0 0 220 96" aria-hidden="true">'
          + '<polygon points="' + [x0, 84, x0 + foot, 84, x0 + foot + dx, 84 - dy, x0 + dx, 84 - dy].join(',') + '" fill="rgba(255,213,79,0.45)" stroke="#ffd54f"/>'
          + '<line x1="4" y1="84" x2="216" y2="84" stroke="#7fd08a" stroke-width="4"/>'
          + '<line x1="' + x0 + '" y1="90" x2="' + (x0 + foot) + '" y2="90" stroke="#fff" stroke-width="3"/>'
          + '</svg>'
          + '<p>同じ量の光が広がる地面：真上からの <b>' + spread.toFixed(1) + '倍</b><br>'
          + (spread > 1.25 ? '光がうすく広がり、あたたまりにくい' : '光が集まり、あたたまりやすい') + '</p>';
      }
      // 東京とヤクーツク（いまの観測地がちがえば、それも）
      const rows = ['tokyo', 'yakutsk'];
      if (!rows.includes(st.place)) rows.push(st.place);
      const table = rows.map((k) => {
        const lat = PLACES[k].lat;
        const c = A.culmination(lat, d.dec);
        const rs = A.sunriseSunset(lat, d.dec);
        const day = rs.state === 'midnightSun' ? '24時間' : rs.state === 'polarNight' ? '0時間' : hm(rs.dayHours);
        const alt = c.alt <= 0 ? '―（のぼらない）' : c.alt.toFixed(1) + '°' + (c.side === 'N' ? '（北の空）' : '');
        return '<tr' + (k === st.place ? ' class="me"' : '') + '><th>' + PLACES[k].name + '</th><td>' + alt + '</td><td>' + day + '</td></tr>';
      }).join('');
      const note = d.lat < 0 ? '南半球は季節が逆（日本が夏のとき、冬）。' : '';
      return '<p class="formula">' + seasonFormula(d) + '</p>'
        + '<div class="cols"><div class="col light">' + light + '</div>'
        + '<div class="col table"><table><tr><th></th><th>南中高度</th><th>昼の長さ</th></tr>' + table + '</table>'
        + '<p class="small">' + note + '気温には、昼の長さも関係する</p></div></div>';
    },
  };
}
