// Public URLs taken from the KayMX discography on Spotify and YouTube Music.
// Track times follow Spotify. The order below is newest release first.
const artist = {
  name: 'KayMX',
  spotify: 'https://open.spotify.com/artist/6prfqpcr1GqbNasJZBSW8H',
  youtube: 'https://music.youtube.com/channel/UCnBvF9Gp6NME3i_KgfBWWSA'
};

function song(title, time, spotifyId, youtubeId) {
  return { title, time, spotify: 'https://open.spotify.com/track/' + spotifyId,
    youtube: 'https://music.youtube.com/watch?v=' + youtubeId };
}

function session(volume, title, type, date, spotifyId, youtubeId, tracks) {
  return {
    id: title.toLowerCase(), title, type, volume, date, tracks,
    credit: artist.name,
    series: 'Freestyle Sessions Vol. ' + volume,
    spotify: 'https://open.spotify.com/album/' + spotifyId,
    youtube: 'https://music.youtube.com/browse/' + youtubeId
  };
}

const sessions = [
  session(3, 'Xeno', 'Album', '2026-12-14', '0OBAKLYVEgBDY3lO5n3XjR', 'MPREb_ZUud5ykmIks', [
    song('Extra',        '2:25', '0GlEIVRBrWkWviKeQKjjoL', '5gbrT_E_toQ'),
    song('Annihilation', '3:41', '5udH8Cji8h1UAB3jadNDVJ', 'iqquowcc0w4'),
    song('Breathe',      '2:10', '7uKbZfPqjW59PvohZHF8VG', 'UGw1DPYQuQ4'),
    song('Disorder',     '2:24', '3YBFw2oVc0u72Z7CHAjlgG', 'id9fSCyjJBk'),
    song('Turnup',       '2:32', '4qfUsQBN3UU2USS7dall4y', '5mp7Dg2WBXg'),
    song('Weapon',       '1:44', '7oSOiUcvLNDSDiJpRAMl0j', 'AUlO5E1DCpY'),
    song('Flight',       '2:44', '6kECsVCQBNMkXpd8yQ31yH', 'JtRYI6TxYuQ')
  ]),
  session(2, 'Smooth', 'EP', '2026-11-16', '0iBvXhPUwdchKgWvR5L3zk', 'MPREb_URnbMmyhjFJ', [
    song('Bedtime',      '2:18', '4cZgTsiJLOroVfx9bfYRxO', '4GO5HStYGIs'),
    song('Rules',        '2:03', '1Qb2fENHRmRHac3zrd8tMQ', 'ClAS8qvTJ_E'),
    song('Truth',        '1:51', '4TTubEMWSAwxW4KV6tW0QI', 'sf4hAaXMQrw'),
    song('Angels',       '2:16', '3Q2eoZiD1nDq5LNrth0IGP', 'jaq2-kBEmmA'),
    song('Sensory',      '2:30', '6ZjyVlnidN2JV1V4DGD9Vw', 'tENUad1gpI4')
  ]),
  session(1, 'Flowstate', 'Album', '2026-10-10', '4Eq4xiskdhCuVg4dHBkXNy', 'MPREb_owdcGTQppO0', [
    song('Fear',         '2:17', '0kOfEZpZzINhF8PVccm408', '7Lzta0V3koQ'),
    song('Impure',       '2:48', '5kFtMCJFTvkpizDd25lEs8', 'UUabM2QNTuU'),
    song('Galaxy',       '2:30', '0OPudyfqHoK0qxafZmKjh2', 'i_MEbUbgJew'),
    song('Shootaz',      '2:26', '2xECRUAC9czhpAv6EnuK6g', 'qLWz0P_KvDM'),
    song('Flow',         '3:27', '6CWywodf8teXWkFBlotva7', 'HU9T6Vt4cMA'),
    song('Spectre',      '2:29', '6eRynZUQlebRY4ASSM4sBk', 'F1aP6q0j4g4'),
    song('Spinnin',      '2:18', '42XHSHlRqeGUG77WX4zB02', 'DYavDDzQnv0')
  ])
];

function single(id, title, date, time, spotifyId, youtubeId, explicit = true, credit = 'WheresCaleb? & KayMX') {
  const item = song(title, time, spotifyId, youtubeId);
  return { ...item, id, type: 'Single', date, explicit, credit };
}
const singles = [
  single('empty-pockets', 'Empty Pockets', '2026-11-11', '2:29', '5tpmJVUrz4caZua9CsH446', '3ajc0ZjbAgk', false),
  single('dope-lean', 'Dope Lean', '2026-11-04', '2:47', '38M9f9RYVKDal06Ok71z6H', '3WV4o_lQaCs', true, 'WheresCaleb?, KayMX & Lit Da Mood'),
  single('kaymx-version', 'Gave My Heart (KayMx Version)', '2026-11-03', '2:14', '0r1epc60bdZBE11lzFI34F', '-HHL05zlOLM'),
  single('kaapstad-kings', 'Kaapstad Kings', '2026-08-29', '2:00', '6zklUGpkYHM4mbPqz2RALy', 'kZq2kXWryrQ'),
  single('gave-my-heart', 'Gave My Heart', '2026-08-26', '2:14', '4pIDTnxhr1hUZsOPyAchWa', 'IxPemid3qCw'),
  single('the-dime', 'The Dime', '2026-08-13', '1:47', '6Ukc9atJo4gyxtFMIqKSL0', 'DWNTH2HP9HA')
];
