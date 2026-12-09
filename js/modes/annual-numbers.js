// 年周運動の数値パネル（画面を使わない計算だけ。テストできるように分けてある）
import * as A from '../astro.js?v=0.18.0';

export function annualNumbers(d) {
  const sIdx = A.southZodiac(d.T);
  const p = A.eclipticAltAz(A.zodiacCenter(sIdx), 0, d.T, d.lat);
  let south = '–';
  if (p.alt > 3) {
    south = A.ZODIAC[sIdx]
      + (Math.abs(A.norm180(p.az)) < 90 ? '（北の空）' : '')
      + (d.sun.alt >= -6 ? '（昼で見えない）' : '');
  }
  return [
    ['太陽の方向の星座', A.ZODIAC[A.sunZodiac(d.T)]],
    ['真夜中に南の星座', A.ZODIAC[A.nightZodiac(d.T)]],
    ['いま南の空の星座', south],
    ['同じ時刻の星の動き', '1か月で30°西へ'],
  ];
}
