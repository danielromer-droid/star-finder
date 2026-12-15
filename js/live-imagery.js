/**
 * Star Finder — Live Daily Space Imagery Engine
 * Real-time & daily official space photography from NASA, NOAA, EUMETSAT, JMA & ESA — 100% free, zero API keys:
 * - Sun: Real-time NASA SDO (AIA 171/304/193/131 Å, HMI Sunspots & Magnetogram) + SOHO LASCO C3 CMEs (~15 min cadence)
 * - Earth (Full 360° Coverage):
 *   · Europe & Africa: Real-time EUMETSAT Meteosat-12 (MTG-I1 · 0°) GeoColor Full Disk + Europe Close-Up (~10 min)
 *   · East Asia & Australia: Real-time JMA / NICT Himawari-9 (140.7°E) True-Color Full Disk (~10 min)
 *   · India & Middle East: Real-time EUMETSAT Meteosat-9 (IODC · 45.5°E) Enhanced Natural Color (~15 min)
 *   · Americas & Pacific: Real-time NOAA GOES-19 & GOES-18 Full Disk GeoColor (~10 min) + daily NASA DSCOVR EPIC (L1)
 * - Moon: Hourly NASA SVS "Dial-a-Moon" LRO render matching tonight's exact phase & libration
 * - Mars: Latest daily raw photographs from NASA JPL Perseverance Rover (Mastcam-Z, Navcam, SuperCam, SHERLOC)
 * - Aurora: Real-time NOAA SWPC Ovation Northern & Southern Hemisphere Aurora Oval maps (~30 min)
 * - Planets: Verified NASA / ESA JWST, Juno, Hubble, Cassini, MESSENGER, Magellan & Voyager mission portraits
 */

function getCacheBucket(minutes = 15) {
  return Math.floor(Date.now() / (minutes * 60 * 1000));
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Format a capture Date into compact local + UTC strings for on-photo HUD & credit line */
function formatCaptureTimestamp(date, { approx = false } = {}) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  const pfx = approx ? '~' : '';
  const pad2 = n => String(n).padStart(2, '0');
  const localDay = `${pad2(date.getDate())} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  const localHM = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  const utcDay = `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
  const utcHM = `${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())} UTC`;
  const isUtcZone = date.getTimezoneOffset() === 0;
  return {
    overlay: isUtcZone
      ? `${pfx}${localDay} · ${utcHM}`
      : `${pfx}${localDay} · ${localHM} (${utcHM})`,
    credit: isUtcZone
      ? `${pfx}${utcDay} ${utcHM}`
      : `${pfx}${utcDay} ${utcHM} · ${localHM} local`
  };
}

/** Format an ISO YYYY-MM-DD date string into a crisp "DD MMM YYYY" label */
function formatIsoDateShort(isoDateStr) {
  const m = String(isoDateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(isoDateStr || '');
  const monthIdx = Number(m[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return String(isoDateStr || '');
  return `${m[3]} ${SHORT_MONTHS[monthIdx]} ${m[1]}`;
}

/** Floor (now - lagMinutes) down to the nearest UTC cadence slot (used before live XML/HEAD arrives or offline) */
function floorUtcSlot(date = new Date(), lagMinutes = 20, stepMinutes = 10) {
  const shiftedMs = date.getTime() - lagMinutes * 60 * 1000;
  const stepMs = stepMinutes * 60 * 1000;
  return new Date(Math.floor(shiftedMs / stepMs) * stepMs);
}

/** Build a live JMA / NICT Himawari-9 True-Color full-disk URL (10-min UTC cadence, zero CORS fetch) */
function buildHimawariUrl(date = new Date(), lagMinutes = 30) {
  const slot = floorUtcSlot(date, lagMinutes, 10);
  const yyyy = slot.getUTCFullYear();
  const mm = String(slot.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(slot.getUTCDate()).padStart(2, '0');
  const hh = String(slot.getUTCHours()).padStart(2, '0');
  const min10 = String(slot.getUTCMinutes()).padStart(2, '0');
  return {
    url: `https://himawari8-dl.nict.go.jp/himawari8/img/D531106/1d/550/${yyyy}/${mm}/${dd}/${hh}${min10}00_0_0.png`,
    date: slot,
    stamp: formatCaptureTimestamp(slot)
  };
}

export const SUN_LIVE_CHANNELS = [
  {
    id: 'aia171',
    shortLabel: '171 Å',
    title: 'NASA SDO · AIA 171 Å (Golden Corona)',
    badge: 'LIVE · ~15 MIN',
    credit: 'NASA SDO / AIA · 600,000 K Solar Corona',
    desc: 'Extreme ultraviolet view of the quiet solar corona and arching magnetic coronal loops captured minutes ago by NASA’s Solar Dynamics Observatory.',
    url: (bust) => `https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0171.jpg?t=${bust}`,
    fallback: './textures/sun.jpg'
  },
  {
    id: 'aia304',
    shortLabel: '304 Å',
    title: 'NASA SDO · AIA 304 Å (Chromosphere)',
    badge: 'LIVE · ~15 MIN',
    credit: 'NASA SDO / AIA · 50,000 K Chromosphere',
    desc: 'Fiery helium-emission view revealing solar filaments, erupting prominences, and active plasma arcs lifting off the Sun’s limb.',
    url: (bust) => `https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0304.jpg?t=${bust}`,
    fallback: './textures/sun.jpg'
  },
  {
    id: 'aia193',
    shortLabel: '193 Å',
    title: 'NASA SDO · AIA 193 Å (Coronal Holes)',
    badge: 'LIVE · ~15 MIN',
    credit: 'NASA SDO / AIA · 1.2M K Corona',
    desc: 'Shows dark coronal holes—open magnetic corridors that stream high-speed solar wind toward Earth and drive aurora.',
    url: (bust) => `https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0193.jpg?t=${bust}`,
    fallback: './textures/sun.jpg'
  },
  {
    id: 'aia131',
    shortLabel: '131 Å',
    title: 'NASA SDO · AIA 131 Å (Solar Flares)',
    badge: 'LIVE · ~15 MIN',
    credit: 'NASA SDO / AIA · 10M K Flare Plasma',
    desc: 'Tuned to super-heated 10-million-kelvin iron ions—highlights the hottest magnetic cores of active solar flares.',
    url: (bust) => `https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0131.jpg?t=${bust}`,
    fallback: './textures/sun.jpg'
  },
  {
    id: 'hmiif',
    shortLabel: 'Sunspots',
    title: 'NASA SDO · HMI Visible Photosphere',
    badge: 'LIVE · ~15 MIN',
    credit: 'NASA SDO / HMI · White-Light Sunspots',
    desc: 'Real-time visible-light view of the Sun’s surface showing active sunspot groups rotating across the solar disk today.',
    url: (bust) => `https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_HMIIF.jpg?t=${bust}`,
    fallback: './textures/sun.jpg'
  },
  {
    id: 'hmibc',
    shortLabel: 'Magnetic',
    title: 'NASA SDO · HMI Magnetogram',
    badge: 'LIVE · ~15 MIN',
    credit: 'NASA SDO / HMI · Magnetic Field Polarity',
    desc: 'Live solar magnetic polarity map—bright white and black regions reveal twisted bipolar active groups capable of launching flares.',
    url: (bust) => `https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_HMIBC.jpg?t=${bust}`,
    fallback: './textures/sun.jpg'
  },
  {
    id: 'sohoc3',
    shortLabel: 'SOHO CME',
    title: 'ESA/NASA SOHO · LASCO C3 Coronagraph',
    badge: 'LIVE · CME WATCH',
    credit: 'ESA / NASA SOHO · L1 Coronagraph',
    desc: 'Wide-field coronagraph blocking the bright solar disk to expose coronal mass ejections (CMEs), planets, and sungrazing comets.',
    url: (bust) => `https://soho.nascom.nasa.gov/data/realtime/c3/512/latest.jpg?t=${bust}`,
    fallback: './textures/sun.jpg'
  }
];

export const PLANET_MISSION_GALLERY = {
  mercury: [
    {
      id: 'mercury-bepi-2026',
      shortLabel: 'BepiColombo ’26',
      title: 'Mercury · ESA/JAXA BepiColombo SIMBIO-SYS',
      badge: 'ESA/JAXA · 18 OCT 2026',
      credit: 'ESA / JAXA / BepiColombo SIMBIO-SYS · Taken 18 Oct 2026',
      capturedAt: 'Taken 18 Oct 2026',
      isArchive: true,
      desc: 'First full-planet portrait captured by BepiColombo’s main science camera (SIMBIO-SYS) on 18 October 2026 ahead of orbit insertion, released 10 December 2026.',
      url: 'https://media.esa.int/global/public/common/misc/2026/12/403033/image-thumb__403033__fit_large/bepicolombo-mpo-simbio-sys-first-mercury-image-2026-10-18.ded0b972.webp',
      fallback: 'https://images-assets.nasa.gov/image/PIA15162/PIA15162~medium.jpg',
      offlineFallback: './textures/mercury.jpg'
    },
    {
      id: 'mercury-bepi-2025',
      shortLabel: 'Flyby ’25',
      title: 'Mercury · BepiColombo 6th Flyby Close-Ups',
      badge: 'ESA/JAXA · 08 JAN 2025',
      credit: 'ESA / JAXA / BepiColombo M-CAM · Taken 08 Jan 2025',
      capturedAt: 'Taken 08 Jan 2025',
      isArchive: true,
      desc: 'Close-range snapshots captured just 295 km above Mercury’s shadowed north pole craters and sunlit northern lava plains during BepiColombo’s sixth flyby.',
      url: 'https://www.esa.int/var/esa/storage/images/esa_multimedia/images/2025/01/best_images_from_bepicolombo_s_sixth_mercury_flyby/26527094-1-eng-GB/Best_images_from_BepiColombo_s_sixth_Mercury_flyby_pillars.jpg',
      fallback: './textures/mercury.jpg',
      offlineFallback: './textures/mercury.jpg'
    },
    {
      id: 'messenger-globe',
      shortLabel: 'MESSENGER',
      title: 'Mercury · NASA MESSENGER Global Mosaic',
      badge: 'MESSENGER · 2011',
      credit: 'NASA / JHU APL / Carnegie · PIA15162 · Mosaic 01 Dec 2011',
      capturedAt: 'Taken 2011 (MDIS Mosaic)',
      isArchive: true,
      desc: 'True-scale global mosaic captured by NASA’s MESSENGER orbiter showing Caloris Basin, cratered silicate crust, and bright ray craters.',
      url: 'https://images-assets.nasa.gov/image/PIA15162/PIA15162~medium.jpg',
      fallback: './textures/mercury.jpg',
      offlineFallback: './textures/mercury.jpg'
    },
    {
      id: 'messenger-color',
      shortLabel: 'Enhanced Color',
      title: 'Mercury · Enhanced Mineral Color View',
      badge: 'MESSENGER · 2013',
      credit: 'NASA / JHU APL / Carnegie · PIA16853 · Mosaic 18 Feb 2013',
      capturedAt: 'Taken 2011–2013',
      isArchive: true,
      desc: 'Enhanced-color spectral map revealing compositional differences across Mercury’s volcanic plains and fresh impact ejecta.',
      url: 'https://images-assets.nasa.gov/image/PIA16853/PIA16853~small.jpg',
      fallback: './textures/mercury.jpg',
      offlineFallback: './textures/mercury.jpg'
    }
  ],
  venus: [
    {
      id: 'venus-parker-2021',
      shortLabel: 'Parker ’21',
      title: 'Venus · NASA Parker Solar Probe Nightside Glow',
      badge: 'PARKER · FEB 2021',
      credit: 'NASA / APL / NRL WISPR · Taken 20 Feb 2021',
      capturedAt: 'Taken 20 Feb 2021',
      isArchive: true,
      desc: 'Visible-light & near-infrared view captured during Parker Solar Probe’s fourth Venus flyby—peering straight through the nightside clouds to Aphrodite Terra’s thermal glow.',
      url: 'https://science.nasa.gov/wp-content/uploads/2023/05/venus-from-parker-solar-probe.webp',
      fallback: 'https://images-assets.nasa.gov/image/PIA23791/PIA23791~small.jpg',
      offlineFallback: './textures/venus.jpg'
    },
    {
      id: 'mariner10-clouds',
      shortLabel: 'Mariner 10',
      title: 'Venus · NASA Mariner 10 Cloud Tops',
      badge: 'MARINER 10 · FEB 1974',
      credit: 'NASA / JPL-Caltech · PIA23791 · Taken 07–08 Feb 1974',
      capturedAt: 'Taken 07–08 Feb 1974',
      isArchive: true,
      desc: 'Natural-color (left) and contrast-enhanced (right) views of Venus’s dense, swirling sulfuric-acid cloud decks captured by Mariner 10 (reprocessed Jun 2020).',
      url: 'https://images-assets.nasa.gov/image/PIA23791/PIA23791~small.jpg',
      fallback: 'https://images-assets.nasa.gov/image/PIA00271/PIA00271~medium.jpg',
      offlineFallback: './textures/venus.jpg'
    },
    {
      id: 'magellan-radar',
      shortLabel: 'Magellan Radar',
      title: 'Venus · NASA Magellan Global Radar Map',
      badge: 'MAGELLAN · 1990–1994',
      credit: 'NASA / JPL-Caltech · PIA00271 · Radar Survey 1990–1994',
      capturedAt: 'Taken 1990–1994',
      isArchive: true,
      desc: 'Synthetic aperture radar mosaic piercing Venus’s opaque clouds to reveal vast volcanic plains, tesserae highlands, and Maxwell Montes.',
      url: 'https://images-assets.nasa.gov/image/PIA00271/PIA00271~medium.jpg',
      fallback: './textures/venus.jpg',
      offlineFallback: './textures/venus.jpg'
    },
    {
      id: 'magellan-east',
      shortLabel: 'East Hemisphere',
      title: 'Venus · Eastern Hemisphere Surface View',
      badge: 'MAGELLAN · 1990–1994',
      credit: 'NASA / JPL-Caltech · PIA00104 · Radar Survey 1990–1994',
      capturedAt: 'Taken 1990–1994',
      isArchive: true,
      desc: 'Global hemisphere projection centered at 180°E highlighting Aphrodite Terra’s towering tectonic rift ridges.',
      url: 'https://images-assets.nasa.gov/image/PIA00104/PIA00104~medium.jpg',
      fallback: './textures/venus.jpg',
      offlineFallback: './textures/venus.jpg'
    }
  ],
  jupiter: [
    {
      id: 'jupiter-hubble-2024',
      shortLabel: 'Hubble ’24',
      title: 'Jupiter · Hubble OPAL True-Color Portrait',
      badge: 'HUBBLE · 05 JAN 2024',
      credit: 'NASA, ESA, STScI, A. Simon (GSFC) · Taken 05 Jan 2024',
      capturedAt: 'Taken 05 Jan 2024',
      isArchive: true,
      desc: 'Ultra-sharp visible-light Hubble OPAL global portrait showcasing Jupiter’s Great Red Spot, counter-rotating equatorial jet streams, and swirling storm ovals.',
      url: 'https://cdn.esahubble.org/archives/images/screen/heic2404b.jpg',
      fallback: './textures/jupiter.jpg',
      offlineFallback: './textures/jupiter.jpg'
    },
    {
      id: 'jupiter-juno-2023',
      shortLabel: 'Juno ’23',
      title: 'Jupiter · NASA Juno Perijove 54 Belts & Zones',
      badge: 'JUNO · 07 SEP 2023',
      credit: 'NASA / JPL-Caltech / SwRI / MSSS · PIA26077 · Taken 07 Sep 2023',
      capturedAt: 'Taken 07 Sep 2023',
      isArchive: true,
      desc: 'Close-range JunoCam portrait captured 84,400 km above Jupiter’s cloud tops during Juno’s 54th flyby, resolving deep cyclonic vortices and banded storms.',
      url: 'https://images-assets.nasa.gov/image/PIA26077/PIA26077~medium.jpg',
      fallback: './textures/jupiter.jpg',
      offlineFallback: './textures/jupiter.jpg'
    },
    {
      id: 'jupiter-jwst',
      shortLabel: 'JWST Auroras',
      title: 'Jupiter · James Webb NIRCam Auroras & Hazes',
      badge: 'JWST · 27 JUL 2022',
      credit: 'NASA, ESA, CSA, Jupiter ERS / J. Schmidt · Taken 27 Jul 2022',
      capturedAt: 'Taken 27 Jul 2022',
      isArchive: true,
      desc: 'Composite near-infrared observation by James Webb revealing glowing polar auroras, high-altitude hazes, and the bright white Great Red Spot.',
      url: 'https://cdn.esawebb.org/archives/images/screen/jupiter-auroras1.jpg',
      fallback: './textures/jupiter.jpg',
      offlineFallback: './textures/jupiter.jpg'
    },
    {
      id: 'jupiter-juno',
      shortLabel: 'Juno Marble',
      title: 'Jupiter · JunoCam Southern Hemisphere Marble',
      badge: 'JUNO · 12 FEB 2019',
      credit: 'NASA / JPL-Caltech / SwRI / MSSS · PIA22946 · Taken 12 Feb 2019',
      capturedAt: 'Taken 12 Feb 2019',
      isArchive: true,
      desc: 'Close-range Perijove 17 marble portrait showing swirling ammonia cloud belts, cyclonic storms, and Jupiter’s iconic Great Red Spot.',
      url: 'https://images-assets.nasa.gov/image/PIA22946/PIA22946~medium.jpg',
      fallback: './textures/jupiter.jpg',
      offlineFallback: './textures/jupiter.jpg'
    }
  ],
  saturn: [
    {
      id: 'saturn-hubble-2025',
      shortLabel: 'Hubble ’25',
      title: 'Saturn · Hubble OPAL Rings & South Pole Decagon',
      badge: 'HUBBLE · 29 AUG 2025',
      credit: 'NASA, ESA, STScI, OPAL · heic2612a · Taken 29 Aug 2025',
      capturedAt: 'Taken 29 Aug 2025',
      isArchive: true,
      desc: 'Recent Hubble OPAL view of Saturn’s nearly edge-on rings paired with the newly discovered 10-sided decagon wave encircling Saturn’s south pole (released Sep 2026).',
      url: 'https://cdn.esahubble.org/archives/images/screen/heic2612a.jpg',
      fallback: './textures/saturn.jpg',
      offlineFallback: './textures/saturn.jpg'
    },
    {
      id: 'saturn-jwst-2024',
      shortLabel: 'JWST ’24',
      title: 'Saturn · James Webb NIRCam Glowing Rings',
      badge: 'JWST · 29 NOV 2024',
      credit: 'NASA, ESA, CSA, STScI · weic2606c · Taken 29 Nov 2024',
      capturedAt: 'Taken 29 Nov 2024',
      isArchive: true,
      desc: 'Infrared Webb portrait highlighting Saturn’s banded atmospheric layers, neon-bright icy rings, and moons Enceladus, Dione, and Janus (released Mar 2026).',
      url: 'https://cdn.esawebb.org/archives/images/screen/weic2606c.jpg',
      fallback: './textures/saturn.jpg',
      offlineFallback: './textures/saturn.jpg'
    },
    {
      id: 'saturn-jwst-2023',
      shortLabel: 'JWST Deep IR',
      title: 'Saturn · James Webb Deep Methane-Band View',
      badge: 'JWST · 25 JUN 2023',
      credit: 'NASA, ESA, CSA, STScI, M. Tiscareno · Taken 25 Jun 2023',
      capturedAt: 'Taken 25 Jun 2023',
      isArchive: true,
      desc: 'Deep 3.23-micron infrared capture where methane-rich Saturn appears dark while its icy ring system blazes against deep space.',
      url: 'https://cdn.esawebb.org/archives/images/screen/saturn1.jpg',
      fallback: './textures/saturn.jpg',
      offlineFallback: './textures/saturn.jpg'
    },
    {
      id: 'saturn-cassini',
      shortLabel: 'Cassini ’08',
      title: 'Saturn · Cassini Natural-Color Portrait',
      badge: 'CASSINI · 23 JUL 2008',
      credit: 'NASA / JPL / SSI · PIA11141 · Taken 23 Jul 2008',
      capturedAt: 'Taken 23 Jul 2008',
      isArchive: true,
      desc: 'True-color mosaic captured in orbit by Cassini showcasing Saturn’s golden atmospheric bands, ring shadows, and Cassini Division.',
      url: 'https://images-assets.nasa.gov/image/PIA11141/PIA11141~medium.jpg',
      fallback: './textures/saturn.jpg',
      offlineFallback: './textures/saturn.jpg'
    }
  ],
  uranus: [
    {
      id: 'uranus-jwst-2025',
      shortLabel: 'JWST ’25',
      title: 'Uranus · James Webb Upper Atmosphere & Rings',
      badge: 'JWST · 19 JAN 2025',
      credit: 'NASA, ESA, CSA, STScI, P. Tiranti · Taken 19 Jan 2025',
      capturedAt: 'Taken 19 Jan 2025',
      isArchive: true,
      desc: 'Latest Webb observation mapping Uranus’s glowing upper atmosphere, auroral bands, and concentric vertical rings across a full rotation (released Feb 2026).',
      url: 'https://cdn.esawebb.org/archives/images/screen/weic2602a.jpg',
      fallback: './textures/uranus.jpg',
      offlineFallback: './textures/uranus.jpg'
    },
    {
      id: 'uranus-jwst',
      shortLabel: 'JWST Rings ’23',
      title: 'Uranus · James Webb NIRCam Rings & Polar Cap',
      badge: 'JWST · 04 SEP 2023',
      credit: 'NASA, ESA, CSA, STScI · weic2332a · Taken 04 Sep 2023',
      capturedAt: 'Taken 04 Sep 2023',
      isArchive: true,
      desc: 'Extraordinary infrared view from James Webb resolving Uranus’s shimmering concentric inner and outer rings, seasonal north polar cap, and moons.',
      url: 'https://cdn.esawebb.org/archives/images/screen/weic2332a.jpg',
      fallback: './textures/uranus.jpg',
      offlineFallback: './textures/uranus.jpg'
    },
    {
      id: 'uranus-voyager',
      shortLabel: 'Voyager 2',
      title: 'Uranus · NASA Voyager 2 Visible-Light Globe',
      badge: 'VOYAGER 2 · JAN 1986',
      credit: 'NASA / JPL-Caltech · PIA18182 · Taken Jan 1986',
      capturedAt: 'Taken Jan 1986',
      isArchive: true,
      desc: 'Classic pale-cyan visible-light portrait captured during Voyager 2’s historic January 1986 close flyby.',
      url: 'https://images-assets.nasa.gov/image/PIA18182/PIA18182~medium.jpg',
      fallback: './textures/uranus.jpg',
      offlineFallback: './textures/uranus.jpg'
    }
  ],
  neptune: [
    {
      id: 'neptune-jwst-auroras',
      shortLabel: 'JWST Auroras',
      title: 'Neptune · Hubble & James Webb First Auroras',
      badge: 'JWST · JUN 2023',
      credit: 'NASA, ESA, CSA, STScI, H. Melin · Taken Jun 2023',
      capturedAt: 'Taken Jun 2023',
      isArchive: true,
      desc: 'First-ever direct detection of Neptune’s cyan-green glowing auroras (right, Hubble + Webb NIRSpec) compared with Hubble visible light (left), released Mar 2025.',
      url: 'https://cdn.esawebb.org/archives/images/screen/weic2507a.jpg',
      fallback: './textures/neptune.jpg',
      offlineFallback: './textures/neptune.jpg'
    },
    {
      id: 'neptune-jwst',
      shortLabel: 'JWST Rings ’22',
      title: 'Neptune · James Webb NIRCam Rings & Triton',
      badge: 'JWST · 12 JUL 2022',
      credit: 'NASA, ESA, CSA, STScI · weic2214a · Taken 12 Jul 2022',
      capturedAt: 'Taken 12 Jul 2022',
      isArchive: true,
      desc: 'Crispest view of Neptune’s faint dusty rings in over 30 years, plus bright methane-ice clouds and its captured moon Triton gleaming above.',
      url: 'https://cdn.esawebb.org/archives/images/screen/weic2214a.jpg',
      fallback: './textures/neptune.jpg',
      offlineFallback: './textures/neptune.jpg'
    },
    {
      id: 'neptune-voyager',
      shortLabel: 'Voyager 2',
      title: 'Neptune · NASA Voyager 2 Deep Azure Globe',
      badge: 'VOYAGER 2 · 20 AUG 1989',
      credit: 'NASA / JPL-Caltech · PIA01492 · Taken 20 Aug 1989',
      capturedAt: 'Taken 20 Aug 1989',
      isArchive: true,
      desc: 'Voyager 2 visible-light portrait captured 4 days before closest approach, showing Neptune’s Great Dark Spot and supersonic cirrus streaks.',
      url: 'https://images-assets.nasa.gov/image/PIA01492/PIA01492~medium.jpg',
      fallback: './textures/neptune.jpg',
      offlineFallback: './textures/neptune.jpg'
    }
  ]
};

/** Compute hourly NASA SVS Dial-a-Moon LRO photo URL matching tonight's exact UTC hour */
export function getLiveMoonEntry(date = new Date(), moonSky = null) {
  const year = date.getUTCFullYear();
  const jan1Ms = Date.UTC(year, 0, 1, 0, 0, 0);
  const hourIdx = Math.max(1, Math.min(8760, Math.floor((date.getTime() - jan1Ms) / 3600000) + 1));
  const padded = String(hourIdx).padStart(4, '0');
  const hourDate = new Date(jan1Ms + (hourIdx - 1) * 3600000);
  const stamp = formatCaptureTimestamp(hourDate);
  const phaseLabel = moonSky?.phaseName ? `${moonSky.illumination}% ${moonSky.phaseName}` : 'Live Phase';

  // NASA SVS 2026 Dial-a-Moon LRO hourly gallery (gracefully falls back to NASA Galileo PIA00405 after 2026 or offline)
  const svsUrl = year === 2026
    ? `https://svs.gsfc.nasa.gov/vis/a000000/a005500/a005587/frames/730x730_1x1_30p/moon.${padded}.jpg`
    : 'https://images-assets.nasa.gov/image/PIA00405/PIA00405~medium.jpg';

  return [
    {
      id: 'moon-live-lro',
      shortLabel: 'Live Phase',
      title: `The Moon Right Now · ${phaseLabel}`,
      badge: year === 2026 ? 'LIVE · HOURLY LRO' : 'NASA LRO / GALILEO',
      credit: `NASA Goddard SVS / LRO · ${stamp?.credit || ''}`,
      capturedAt: stamp?.overlay || '',
      desc: 'Real-time hourly NASA Lunar Reconnaissance Orbiter elevation & albedo view matching tonight’s exact illumination phase, terminator shadow, and libration.',
      url: svsUrl,
      fallback: 'https://images-assets.nasa.gov/image/PIA00405/PIA00405~medium.jpg',
      offlineFallback: './textures/moon.jpg'
    },
    {
      id: 'moon-galileo',
      shortLabel: 'Full Globe',
      title: 'The Moon · NASA Galileo Global View',
      badge: 'GALILEO · 07 DEC 1992',
      credit: 'NASA / JPL · Galileo PIA00405 · Taken 07 Dec 1992',
      capturedAt: 'Taken 07 Dec 1992',
      isArchive: true,
      desc: 'Full-disk spacecraft photograph showing the dark basaltic lunar maria (Sea of Tranquility, Ocean of Storms) and bright highland ray craters.',
      url: 'https://images-assets.nasa.gov/image/PIA00405/PIA00405~medium.jpg',
      fallback: './textures/moon.jpg',
      offlineFallback: './textures/moon.jpg'
    }
  ];
}

/** Real-time NOAA SWPC Ovation Aurora Oval image for observer's hemisphere */
export function getLiveAuroraMap(latDeg = 45) {
  const isNorth = latDeg >= 0;
  const hemi = isNorth ? 'north' : 'south';
  const bust = getCacheBucket(10);
  return {
    title: `NOAA SWPC · ${isNorth ? 'Northern' : 'Southern'} Aurora Oval`,
    badge: 'LIVE · ~30 MIN',
    credit: 'NOAA Space Weather Prediction Center · Ovation Prime',
    desc: `Real-time 30-minute geomagnetic aurora probability map for the ${isNorth ? 'Northern' : 'Southern'} Hemisphere derived from live DSCOVR solar wind measurements.`,
    url: `https://services.swpc.noaa.gov/images/animations/ovation/${hemi}/latest.jpg?t=${bust}`
  };
}

export class LiveImageryManager {
  constructor() {
    this.epicItems = [];
    this.marsItems = [];
    this.satTimestamps = {
      mtg12: null,  // { iso, date } from EUMETSAT mtg_fd:rgb_geocolour WMS GetCapabilities
      iodc: null,   // { iso, date } from EUMETSAT msg_iodc:rgb_naturalenhncd WMS GetCapabilities
      goes19: null, // { date } from NOAA GOES-19 HEAD Last-Modified
      goes18: null  // { date } from NOAA GOES-18 HEAD Last-Modified
    };
    this.epicLoaded = false;
    this.marsLoaded = false;
    this.satTimesLoaded = false;
    this.lastFetchMs = 0;
  }

  /** Fetch exact live capture timestamps for EUMETSAT Meteosat-12/9 and NOAA GOES-19/18 (CORS-open) */
  async refreshEarthSatTimestamps() {
    const fetchWmsLatest = async (url) => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4500);
      try {
        const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
        if (!res.ok) return null;
        const xml = await res.text();
        // Extract default="YYYY-MM-DDTHH:MM:SSZ" from <Dimension name="time" ...>
        const mDefault = xml.match(/<Dimension[^>]*name="time"[^>]*default="([^"]+)"/i);
        let iso = mDefault?.[1] || '';
        if (!iso) {
          const mSpan = xml.match(/<Dimension[^>]*name="time"[^>]*>[^<]*\/([0-9TZ:.-]+)\/PT/i);
          iso = mSpan?.[1] || '';
        }
        if (!iso) return null;
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return null;
        return { iso, date: d };
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    };

    const fetchHeadLastMod = async (url) => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      try {
        const res = await fetch(url, { method: 'HEAD', signal: ctrl.signal, cache: 'no-store' });
        if (!res.ok) return null;
        const lm = res.headers.get('last-modified');
        if (!lm) return null;
        const d = new Date(lm);
        if (Number.isNaN(d.getTime())) return null;
        return { date: d };
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    };

    const [mtg12, iodc, goes19, goes18] = await Promise.all([
      fetchWmsLatest('https://view.eumetsat.int/geoserver/mtg_fd/rgb_geocolour/wms?service=WMS&version=1.3.0&request=GetCapabilities'),
      fetchWmsLatest('https://view.eumetsat.int/geoserver/msg_iodc/rgb_naturalenhncd/wms?service=WMS&version=1.3.0&request=GetCapabilities'),
      fetchHeadLastMod('https://cdn.star.nesdis.noaa.gov/GOES19/ABI/FD/GEOCOLOR/678x678.jpg'),
      fetchHeadLastMod('https://cdn.star.nesdis.noaa.gov/GOES18/ABI/FD/GEOCOLOR/678x678.jpg')
    ]);

    let updated = false;
    if (mtg12) { this.satTimestamps.mtg12 = mtg12; updated = true; }
    if (iodc) { this.satTimestamps.iodc = iodc; updated = true; }
    if (goes19) { this.satTimestamps.goes19 = goes19; updated = true; }
    if (goes18) { this.satTimestamps.goes18 = goes18; updated = true; }
    if (updated) this.satTimesLoaded = true;
    return updated;
  }

  /** Fetch live Earth satellite timestamps + NASA DSCOVR EPIC daily Earth photos + NASA JPL Perseverance Mars photos */
  async refreshLiveFeeds({ onTimestampsReady } = {}) {
    const [satTimesRes, epicRes, marsRes] = await Promise.allSettled([
      this.refreshEarthSatTimestamps().then(ok => {
        if (ok) onTimestampsReady?.();
        return ok;
      }),
      this._fetchEarthEpic(),
      this._fetchMarsPerseverance()
    ]);
    this.lastFetchMs = Date.now();
    return {
      satTimes: satTimesRes.status === 'fulfilled' && satTimesRes.value,
      epic: epicRes.status === 'fulfilled' && epicRes.value,
      mars: marsRes.status === 'fulfilled' && marsRes.value
    };
  }

  async _fetchEarthEpic() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5500);
    try {
      const res = await fetch('https://epic.gsfc.nasa.gov/api/natural', { signal: ctrl.signal });
      if (!res.ok) return false;
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) return false;

      // Pick the latest image plus 2 spaced frames around Earth's daily rotation
      const latest = rows[rows.length - 1];
      const dStr = String(latest.date || '');
      const parts = dStr.slice(0, 10).split('-');
      if (parts.length !== 3) return false;
      const [yyyy, mm, dd] = parts;
      const epicDate = new Date(dStr.replace(' ', 'T') + (dStr.endsWith('Z') ? '' : 'Z'));
      const epicStamp = formatCaptureTimestamp(epicDate);

      this.epicItems = [latest].map(item => ({
        id: `epic-${item.identifier}`,
        shortLabel: 'DSCOVR L1',
        title: 'Earth from Deep Space · NASA DSCOVR EPIC',
        badge: `DAILY · ${yyyy}-${mm}-${dd}`,
        credit: `NASA EPIC / NOAA DSCOVR (L1 · 1.5M km) · ${epicStamp?.credit || `${dStr} UTC`}`,
        capturedAt: epicStamp?.overlay || `${dStr} UTC`,
        desc: 'Full sunlit disk of Earth photographed from the Sun–Earth L1 Lagrange point 1.5 million kilometers away by NASA’s EPIC camera.',
        url: `https://epic.gsfc.nasa.gov/archive/natural/${yyyy}/${mm}/${dd}/jpg/${item.image}.jpg`,
        fallback: `https://cdn.star.nesdis.noaa.gov/GOES19/ABI/FD/GEOCOLOR/678x678.jpg?t=${getCacheBucket(10)}`,
        offlineFallback: './textures/earth.jpg'
      }));
      this.epicLoaded = true;
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async _fetchMarsPerseverance() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    try {
      const url = 'https://images-api.nasa.gov/search?q=Perseverance+Jezero&media_type=image&year_start=2023&page_size=8';
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) return false;
      const data = await res.json();
      const rawItems = Array.isArray(data?.collection?.items) ? data.collection.items : [];
      if (rawItems.length === 0) return false;

      const picked = [];
      for (const item of rawItems) {
        const meta = item?.data?.[0];
        const link = item?.links?.find(l => l.render === 'image' && l.href);
        if (!meta || !link) continue;
        // Prefer crisp medium-resolution NASA asset over tiny thumb
        const imgUrl = link.href.replace('~thumb.jpg', '~medium.jpg');
        const dateStr = String(meta.date_created || '').slice(0, 10);
        const prettyDate = dateStr ? formatIsoDateShort(dateStr) : '';
        const descClean = String(meta.description || 'Surface view captured by NASA’s Perseverance Rover in Jezero Crater, Mars.')
          .replace(/<[^>]+>/g, '')
          .slice(0, 210);

        picked.push({
          id: `mars-nasa-${meta.nasa_id || picked.length}`,
          shortLabel: picked.length === 0 ? 'Perseverance' : `Jezero #${picked.length + 1}`,
          title: meta.title || 'Mars Surface · NASA Perseverance Rover',
          badge: prettyDate ? `PERSEVERANCE · ${prettyDate.toUpperCase()}` : 'NASA PERSEVERANCE',
          credit: `NASA / JPL-Caltech · ${meta.nasa_id || 'Mars 2020'}${prettyDate ? ` · Taken ${prettyDate}` : ''}`,
          capturedAt: prettyDate ? `Taken ${prettyDate}` : '',
          isArchive: true,
          desc: descClean.length >= 210 ? `${descClean}…` : descClean,
          url: imgUrl,
          fallback: link.href,
          offlineFallback: './textures/mars.jpg'
        });
        if (picked.length >= 3) break;
      }

      if (picked.length > 0) {
        this.marsItems = picked;
        this.marsLoaded = true;
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Return all available live / mission photography items for a Solar System body */
  getItemsForWorld(worldId, { now = new Date(), moonSky = null } = {}) {
    const bust15 = getCacheBucket(15);
    const bust10 = getCacheBucket(10);

    if (worldId === 'sun') {
      return SUN_LIVE_CHANNELS.map(ch => ({
        ...ch,
        url: ch.url(bust15),
        offlineFallback: './textures/sun.jpg'
      }));
    }

    if (worldId === 'earth') {
      const himawariPrimary = buildHimawariUrl(now, 30);
      const himawariBackup = buildHimawariUrl(now, 60);

      const mtgLive = this.satTimestamps.mtg12;
      const mtgStamp = mtgLive
        ? formatCaptureTimestamp(mtgLive.date, { approx: false })
        : formatCaptureTimestamp(floorUtcSlot(now, 20, 10), { approx: true });
      const mtgTimeParam = mtgLive?.iso ? `&time=${encodeURIComponent(mtgLive.iso)}` : `&_t=${bust10}`;

      const iodcLive = this.satTimestamps.iodc;
      const iodcStamp = iodcLive
        ? formatCaptureTimestamp(iodcLive.date, { approx: false })
        : formatCaptureTimestamp(floorUtcSlot(now, 25, 15), { approx: true });
      const iodcTimeParam = iodcLive?.iso ? `&time=${encodeURIComponent(iodcLive.iso)}` : `&_t=${bust10}`;

      const goes19Live = this.satTimestamps.goes19;
      const goes19Stamp = goes19Live
        ? formatCaptureTimestamp(goes19Live.date, { approx: false })
        : formatCaptureTimestamp(floorUtcSlot(now, 15, 10), { approx: true });

      const goes18Live = this.satTimestamps.goes18;
      const goes18Stamp = goes18Live
        ? formatCaptureTimestamp(goes18Live.date, { approx: false })
        : formatCaptureTimestamp(floorUtcSlot(now, 15, 10), { approx: true });

      const liveEarthSats = [
        {
          id: 'mtg12-europe-africa',
          shortLabel: 'Europe & Africa',
          title: 'Live Earth · EUMETSAT Meteosat-12 (Europe & Africa)',
          badge: 'LIVE · ~10 MIN',
          credit: `EUMETSAT Meteosat-12 (MTG-I1 · 0°) · ${mtgStamp.credit}`,
          capturedAt: mtgStamp.overlay,
          desc: 'Real-time European geostationary GeoColor view centered at 0° longitude—live cloud systems over Europe, Africa, and the Atlantic with city lights on the night side.',
          url: `https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetMap&layers=mtg_fd:rgb_geocolour&bbox=-5800000,-5800000,5800000,5800000&width=900&height=900&srs=AUTO:97004,9001,0,0&styles=&format=image/jpeg&bgcolor=0x000000${mtgTimeParam}`,
          fallback: './textures/earth.jpg',
          offlineFallback: './textures/earth.jpg'
        },
        {
          id: 'mtg12-europe-zoom',
          shortLabel: 'Europe Zoom',
          title: 'Live Europe · EUMETSAT Meteosat-12 Regional View',
          badge: 'LIVE · ~10 MIN',
          credit: `EUMETSAT Meteosat-12 Regional · ${mtgStamp.credit}`,
          capturedAt: mtgStamp.overlay,
          desc: 'High-detail close-up of Europe and the Mediterranean showing live weather fronts, daytime cloud cover, and nighttime city lights from 35,786 km altitude.',
          url: `https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetMap&layers=mtg_fd:rgb_geocolour,backgrounds:ne_10m_coastline,backgrounds:ne_boundary_lines_land&bbox=-2500000,3050000,3750000,5450000&width=1000&height=560&srs=AUTO:97004,9001,0,0&styles=&format=image/jpeg&bgcolor=0x000000${mtgTimeParam}`,
          fallback: './textures/earth.jpg',
          offlineFallback: './textures/earth.jpg'
        },
        {
          id: 'himawari9-east-asia',
          shortLabel: 'East Asia',
          title: 'Live Asia & Australia · JMA Himawari-9 Full Disk',
          badge: 'LIVE · ~10 MIN',
          credit: `JMA / NICT Himawari-9 (140.7°E) · ${himawariPrimary.stamp.credit}`,
          capturedAt: himawariPrimary.stamp.overlay,
          desc: 'Real-time true-color full disk from Japan’s Himawari-9 geostationary satellite covering East Asia, China, Japan, Southeast Asia, Australia, and the Western Pacific.',
          url: himawariPrimary.url,
          fallback: himawariBackup.url,
          offlineFallback: './textures/earth.jpg'
        },
        {
          id: 'meteosat9-india-mideast',
          shortLabel: 'India & Mid-East',
          title: 'Live India & Middle East · EUMETSAT Meteosat-9 (IODC)',
          badge: 'LIVE · ~15 MIN',
          credit: `EUMETSAT Meteosat-9 (45.5°E) · ${iodcStamp.credit}`,
          capturedAt: iodcStamp.overlay,
          desc: 'Live geostationary Indian Ocean view capturing India, Central & West Asia, the Arabian Peninsula, East Africa, and the Indian Ocean.',
          url: `https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetMap&layers=msg_iodc:rgb_naturalenhncd&bbox=-5800000,-5800000,5800000,5800000&width=900&height=900&srs=AUTO:97004,9001,45.5,0&styles=&format=image/jpeg&bgcolor=0x000000${iodcTimeParam}`,
          fallback: './textures/earth.jpg',
          offlineFallback: './textures/earth.jpg'
        },
        {
          id: 'goes19-east',
          shortLabel: 'Americas',
          title: 'Live Americas · NOAA GOES-19 Full Disk (Atlantic)',
          badge: 'LIVE · ~10 MIN',
          credit: `NOAA / NESDIS GOES-19 (75.2°W) · ${goes19Stamp.credit}`,
          capturedAt: goes19Stamp.overlay,
          desc: 'True-color daytime clouds and infrared nighttime city-light view spanning North & South America and the Atlantic Ocean—updated every 10 minutes.',
          url: `https://cdn.star.nesdis.noaa.gov/GOES19/ABI/FD/GEOCOLOR/678x678.jpg?t=${bust10}`,
          fallback: './textures/earth.jpg',
          offlineFallback: './textures/earth.jpg'
        },
        {
          id: 'goes18-west',
          shortLabel: 'Pacific',
          title: 'Live Pacific · NOAA GOES-18 Full Disk (West)',
          badge: 'LIVE · ~10 MIN',
          credit: `NOAA / NESDIS GOES-18 (137.2°W) · ${goes18Stamp.credit}`,
          capturedAt: goes18Stamp.overlay,
          desc: 'Live geostationary GeoColor view spanning the Pacific Ocean, western Americas, Hawaii, and Oceania—refreshed every 10 minutes.',
          url: `https://cdn.star.nesdis.noaa.gov/GOES18/ABI/FD/GEOCOLOR/678x678.jpg?t=${bust10}`,
          fallback: './textures/earth.jpg',
          offlineFallback: './textures/earth.jpg'
        }
      ];
      return [...liveEarthSats, ...this.epicItems];
    }

    if (worldId === 'moon') {
      return getLiveMoonEntry(now, moonSky);
    }

    if (worldId === 'mars') {
      const curiosityMars = {
        id: 'mars-curiosity',
        shortLabel: 'Curiosity Rover',
        title: 'Mars · NASA Curiosity Rover at Gale Crater',
        badge: 'CURIOSITY · 11 OCT 2019',
        credit: 'NASA / JPL-Caltech / MSSS · PIA23378 · Taken 11 Oct 2019',
        capturedAt: 'Taken 11 Oct 2019',
        isArchive: true,
        desc: 'High-resolution panorama captured by NASA’s Curiosity Rover inside Gale Crater on the flanks of Mount Sharp.',
        url: 'https://images-assets.nasa.gov/image/PIA23378/PIA23378~medium.jpg',
        fallback: './textures/mars.jpg',
        offlineFallback: './textures/mars.jpg'
      };
      const globalMars = {
        id: 'mars-global',
        shortLabel: 'Global View',
        title: 'Mars · NASA Viking Global Mosaic',
        badge: 'VIKING · 1976–1980',
        credit: 'NASA / JPL / USGS · PIA00407 · Viking Orbiter 1976–1980',
        capturedAt: 'Taken 1976–1980',
        isArchive: true,
        desc: 'Full-disk planetary view highlighting the 4,000-km-long Valles Marineris canyon system and towering Tharsis shield volcanoes.',
        url: 'https://images-assets.nasa.gov/image/PIA00407/PIA00407~medium.jpg',
        fallback: './textures/mars.jpg',
        offlineFallback: './textures/mars.jpg'
      };
      return [...this.marsItems, curiosityMars, globalMars];
    }

    return (PLANET_MISSION_GALLERY[worldId] || []).map(item => ({
      ...item,
      offlineFallback: item.offlineFallback || item.fallback
    }));
  }

  /** Return the single hero live/mission photo preview for a 3D Mission Dossier */
  getFeaturedPhotoForBody(bodyId, opts = {}) {
    const items = this.getItemsForWorld(bodyId, opts);
    return items.length > 0 ? items[0] : null;
  }
}

export const IMAGERY_WORLDS = [
  { id: 'sun', label: 'Sun', live: true, color: '#ffcc44' },
  { id: 'earth', label: 'Earth', live: true, color: '#3898ff' },
  { id: 'moon', label: 'Moon', live: true, color: '#dce4f2' },
  { id: 'mars', label: 'Mars', live: true, color: '#e26a48' },
  { id: 'jupiter', label: 'Jupiter', live: false, color: '#e0b084' },
  { id: 'saturn', label: 'Saturn', live: false, color: '#f0d29c' },
  { id: 'venus', label: 'Venus', live: false, color: '#e8c488' },
  { id: 'mercury', label: 'Mercury', live: false, color: '#b4bcc9' },
  { id: 'uranus', label: 'Uranus', live: false, color: '#7de0f0' },
  { id: 'neptune', label: 'Neptune', live: false, color: '#4d7eff' }
];

/**
 * Verified 24/7 Official Live ISS Video Streams (Zero third-party restreamers):
 * - Sen SpaceTV-1 (sen.com/live): Sen's own 4K UHD multi-camera payload on ESA's Columbus module,
 *   using the exact same privacy-enhanced youtube-nocookie.com player embedded on sen.com/live.
 * - Official NASA ISS HD Earth Views (@NASA · 1NnJYU17ulc): Direct non-commercial U.S. government NASA
 *   external high-definition Earth-viewing camera feed from the ISS.
 * - Official NASA ISS Mission Cam (@NASA · zY-ep8L9KGQ): Direct non-commercial U.S. government NASA
 *   live station feed showing exterior views and astronauts working inside when on duty.
 */
export const LIVE_VIDEO_STREAMS = [
  {
    id: 'sen-stv1',
    shortLabel: 'Sen 4K ISS',
    kicker: 'SEN · SPACETV-1 4K',
    title: 'Earth Live in 4K from the ISS · Sen SpaceTV-1',
    badge: 'LIVE · 4K',
    sourceLabel: 'Open sen.com/live ↗',
    pipSourceLabel: 'sen.com/live ↗',
    sourceUrl: 'https://www.sen.com/live',
    credit: 'Sen SpaceTV-1 · ESA Columbus Module (ISS)',
    desc: 'Three external 4K cameras owned and operated by Sen aboard the ISS streaming Earth’s horizon, nadir ground views, and Harmony docking port. A dark frame means the ISS is crossing Earth’s night side.',
    embedUrl: 'https://www.youtube-nocookie.com/embed/fO9e9jnhYK8?controls=1&rel=0&playsinline=1&iv_load_policy=3',
    pipEmbedUrl: 'https://www.youtube-nocookie.com/embed/fO9e9jnhYK8?controls=1&rel=0&playsinline=1&iv_load_policy=3',
    posterUrl: 'https://i.ytimg.com/vi/fO9e9jnhYK8/hqdefault.jpg'
  },
  {
    id: 'nasa-iss-hd',
    shortLabel: 'NASA HD Earth',
    kicker: 'OFFICIAL @NASA · HD',
    title: 'Live High-Definition Views from the International Space Station (Official NASA Stream)',
    badge: 'OFFICIAL NASA',
    sourceLabel: 'Open NASA Stream ↗',
    pipSourceLabel: 'NASA HD ↗',
    sourceUrl: 'https://www.youtube.com/watch?v=1NnJYU17ulc',
    credit: 'NASA · Official Non-Commercial ISS External HD Feed',
    desc: 'Direct official NASA high-definition exterior camera views looking down on Earth from 420 km altitude—straight from NASA’s official U.S. government channel with zero third-party restreamers.',
    embedUrl: 'https://www.youtube-nocookie.com/embed/1NnJYU17ulc?controls=1&rel=0&playsinline=1&iv_load_policy=3',
    pipEmbedUrl: 'https://www.youtube-nocookie.com/embed/1NnJYU17ulc?controls=1&rel=0&playsinline=1&iv_load_policy=3',
    posterUrl: 'https://i.ytimg.com/vi/1NnJYU17ulc/hqdefault.jpg'
  },
  {
    id: 'nasa-iss-live',
    shortLabel: 'NASA ISS Cam',
    kicker: 'OFFICIAL @NASA · LIVE',
    title: 'Live Video from the International Space Station (Official NASA Stream)',
    badge: 'OFFICIAL NASA',
    sourceLabel: 'Open NASA Stream ↗',
    pipSourceLabel: 'NASA Live ↗',
    sourceUrl: 'https://www.youtube.com/watch?v=zY-ep8L9KGQ',
    credit: 'NASA · Official Non-Commercial ISS Mission Feed',
    desc: 'Direct official NASA ISS operations stream showing external space station cameras plus live views of astronauts working inside the orbiting laboratory whenever crew are on duty.',
    embedUrl: 'https://www.youtube-nocookie.com/embed/zY-ep8L9KGQ?controls=1&rel=0&playsinline=1&iv_load_policy=3',
    pipEmbedUrl: 'https://www.youtube-nocookie.com/embed/zY-ep8L9KGQ?controls=1&rel=0&playsinline=1&iv_load_policy=3',
    posterUrl: 'https://i.ytimg.com/vi/zY-ep8L9KGQ/hqdefault.jpg'
  }
];

