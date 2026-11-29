// 状態から計算で決まる値を、1回だけ計算してみんなで使う（神目線・人目線・数値パネルで食い違わないように）
import { state, getPlace, getVersion } from './state.js?v=0.7.12';
import { STARS, TRACKS } from './data/stars.js?v=0.7.12';
import * as A from './astro.js?v=0.7.12';

/** いま「通り道」を描いている星（なければ null）。ra は度 */
export function getTracked(s = state) {
  if (!s.showStars) return null;
  if (s.track === 'marker') return s.marker || null;
  const t = TRACKS[s.track];
  if (!t || !t.star) return null;
  const star = STARS[t.star];
  return { ra: star.ra * 15, dec: star.dec, name: t.name };
}

let cache = null;
let cacheVersion = -1;

export function derive() {
  if (cache && cacheVersion === getVersion()) return cache;
  const place = getPlace();
  const lat = place.lat;
  const T = state.T;
  const clock = A.splitT(A.roundToMinute(T)); // 表示用（分に丸める）
  const dec = A.sunDecOfDay(T); // その日の太陽の赤緯
  const lst = A.lst(T);
  const sun = A.sunAltAz(T, lat);
  const tracked = getTracked();
  const body = tracked ? A.altAz(tracked.ra, tracked.dec, lst, lat) : sun;
  cache = {
    T, place, lat, clock, dec, lst, sun,
    lambda: A.sunLongitude(T),
    rs: A.sunriseSunset(lat, dec),
    culm: A.culmination(lat, dec),
    atPole: Math.abs(lat) > 89.5,
    dayK: Math.max(0, Math.min(1, (sun.alt + 6) / 18)), // 1 = 昼、0 = 夜
    tracked, body,
    // 星が北の空で北極星のまわりを回る（しずまない）か
    circumpolar: tracked ? A.sunriseSunset(lat, tracked.dec).state === 'midnightSun' : false,
  };
  cacheVersion = getVersion();
  return cache;
}
