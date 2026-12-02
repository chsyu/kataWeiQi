/**
 * Turns a KataGo humanSLProfile id into something a player can read:
 * `rank_5k` -> "5 kyu", `preaz_1d` -> "1 dan (pre-AlphaGo style)",
 * `proyear_1950` -> "Pro, 1950".
 */
export function describeHumanProfile(profile: string, lang: 'zh-TW' | 'en' = 'en'): string {
  const isZh = lang === 'zh-TW';
  if (profile.startsWith('proyear_')) {
    const year = profile.slice('proyear_'.length);
    return isZh ? `職業，${year}` : `Pro, ${year}`;
  }
  const preAz = profile.startsWith('preaz_');
  if (!preAz && !profile.startsWith('rank_')) return profile;
  const rank = profile.slice(preAz ? 'preaz_'.length : 'rank_'.length);
  const parts = rank.split('_');
  const label = parts.map((part) => readRank(part, isZh)).join(isZh ? ' 對 ' : ' vs ');
  return preAz
    ? (isZh ? `${label}（AlphaGo 前風格）` : `${label} (pre-AlphaGo style)`)
    : label;
}

function readRank(rank: string, isZh: boolean): string {
  const match = /^(\d+)([kd])$/.exec(rank);
  if (!match) return rank;
  if (isZh) return `${match[1]}${match[2] === 'k' ? '級' : '段'}`;
  return `${match[1]} ${match[2] === 'k' ? 'kyu' : 'dan'}`;
}
