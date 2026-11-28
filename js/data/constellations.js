/**
 * Constellations Database (36 Major Northern, Equatorial & Southern Constellations)
 * Includes:
 * - Stick-figure star-to-star lines
 * - Star-anchored celestial silhouette paths ("forms") projected directly on the sky sphere
 * - Observational tips, best season, and mythological descriptions
 */

import { STAR_MAP } from './stars.js';

/**
 * Helper to resolve a star-anchored control point into celestial { ra, dec }.
 * Supports:
 * - 'starId'
 * - ['starId', dEastDeg, dNorthDeg]  (angular offset in degrees: +dEast increases RA, +dNorth increases Dec)
 * - ['mid', 'starA', 'starB', dEastDeg, dNorthDeg]
 */
function resolvePoint(spec) {
  if (typeof spec === 'string') {
    const s = STAR_MAP[spec];
    if (!s) throw new Error(`Unknown star in constellation form: ${spec}`);
    return { ra: s.ra, dec: s.dec };
  }
  if (spec[0] === 'mid') {
    const a = STAR_MAP[spec[1]];
    const b = STAR_MAP[spec[2]];
    if (!a || !b) throw new Error(`Unknown star in midpoint: ${spec[1]}, ${spec[2]}`);
    // Handle RA wraparound across 0h/24h
    let raA = a.ra;
    let raB = b.ra;
    if (Math.abs(raA - raB) > 12) {
      if (raA < raB) raA += 24;
      else raB += 24;
    }
    const baseRa = ((raA + raB) / 2) % 24;
    const baseDec = (a.dec + b.dec) / 2;
    const cosDec = Math.max(0.15, Math.cos((baseDec * Math.PI) / 180));
    const dx = spec[3] || 0;
    const dy = spec[4] || 0;
    return {
      ra: (baseRa + dx / (15 * cosDec) + 24) % 24,
      dec: Math.max(-89.5, Math.min(89.5, baseDec + dy))
    };
  }
  const s = STAR_MAP[spec[0]];
  if (!s) throw new Error(`Unknown star in offset point: ${spec[0]}`);
  const cosDec = Math.max(0.15, Math.cos((s.dec * Math.PI) / 180));
  const dx = spec[1] || 0;
  const dy = spec[2] || 0;
  return {
    ra: (s.ra + dx / (15 * cosDec) + 24) % 24,
    dec: Math.max(-89.5, Math.min(89.5, s.dec + dy))
  };
}

const RAW_CONSTELLATIONS = [
  {
    id: 'Ori', name: 'Orion', english: 'The Hunter', hemisphere: 'Equatorial', bestSeason: 'Winter',
    desc: 'The most recognizable constellation in the night sky, visible from almost everywhere on Earth. Three bright stars form Orion’s Belt, flanked by fiery red Betelgeuse and blazing blue-white Rigel.',
    lines: [
      ['betelgeuse', 'meissa'], ['meissa', 'bellatrix'], ['bellatrix', 'betelgeuse'],
      ['betelgeuse', 'alnitak'], ['bellatrix', 'mintaka'],
      ['mintaka', 'alnilam'], ['alnilam', 'alnitak'],
      ['alnitak', 'saiph'], ['mintaka', 'rigel'], ['rigel', 'saiph'],
      ['alnilam', 'hatysa'],
      ['bellatrix', 'ori_pi3'], ['ori_pi3', 'ori_pi4'], ['ori_pi4', 'ori_pi5'],
      ['betelgeuse', 'ori_nu'], ['ori_nu', 'ori_chi1']
    ],
    forms: [
      // Hunter's cloak/torso & belted tunic
      { closed: true, pts: [
        ['meissa', 0, 2.2], ['betelgeuse', 2.0, 1.5], ['alnitak', 1.8, 0.2],
        ['saiph', 1.8, -1.8], ['hatysa', 0, -2.5], ['rigel', -1.8, -1.8],
        ['mintaka', -1.8, 0.2], ['bellatrix', -2.0, 1.5]
      ]},
      // Lion-skin shield arc
      { closed: false, pts: [
        ['ori_pi3', -1.2, 3.0], ['ori_pi3', -1.8, 0.2], ['ori_pi4', -2.0, -0.5], ['ori_pi5', -1.5, -2.8]
      ]},
      // Raised club
      { closed: false, pts: [
        ['betelgeuse', 1.2, 1.2], ['ori_nu', 1.2, 0.5], ['ori_chi1', 0.6, 2.2], ['ori_chi1', -1.2, 1.8]
      ]}
    ]
  },
  {
    id: 'UMa', name: 'Ursa Major', english: 'The Great Bear', hemisphere: 'North', bestSeason: 'Spring',
    desc: 'Home to the iconic Big Dipper asterism, whose two outer bowl stars (Dubhe and Merak) point straight to Polaris. In mythology, Zeus placed the Great Bear among the northern stars.',
    lines: [
      ['dubhe', 'merak'], ['merak', 'phecda'], ['phecda', 'megrez'], ['megrez', 'dubhe'],
      ['megrez', 'alioth'], ['alioth', 'mizar'], ['mizar', 'alkaid'],
      ['dubhe', 'uma_upsilon'], ['uma_upsilon', 'muscida'], ['muscida', 'uma_theta'],
      ['uma_theta', 'talitha'], ['merak', 'uma_theta'],
      ['phecda', 'uma_psi'], ['uma_psi', 'tania_australis'], ['uma_psi', 'alula_borealis']
    ],
    forms: [
      // Striding Great Bear silhouette
      { closed: true, pts: [
        ['muscida', -2.2, 1.8], ['uma_upsilon', -0.5, 3.2], ['dubhe', 0, 3.5],
        ['megrez', 0.5, 2.8], ['alioth', 1.0, 2.2], ['mizar', 1.5, 1.8], ['alkaid', 1.8, -0.6],
        ['mizar', 0.2, -1.5], ['phecda', 1.8, -3.5], ['alula_borealis', 1.5, -2.0],
        ['alula_borealis', -1.5, -1.5], ['tania_australis', 0, -2.2], ['uma_psi', -1.8, -1.5],
        ['talitha', 1.2, -2.2], ['talitha', -2.0, -1.0], ['uma_theta', -2.5, 0.5], ['muscida', -2.6, -1.2]
      ]}
    ]
  },
  {
    id: 'UMi', name: 'Ursa Minor', english: 'The Little Bear', hemisphere: 'North', bestSeason: 'Year-round (North)',
    desc: 'Also known as the Little Dipper, anchored at the tip of its handle by Polaris, the North Star. Travelers have navigated by its unchanging northern beacon for millennia.',
    lines: [
      ['polaris', 'yildun'], ['yildun', 'umi_eps'], ['umi_eps', 'umi_zeta'],
      ['umi_zeta', 'kochab'], ['kochab', 'pherkad'], ['pherkad', 'umi_eta'], ['umi_eta', 'umi_zeta']
    ],
    forms: [
      { closed: true, pts: [
        ['polaris', 0, 0.6], ['yildun', 1.0, 0.6], ['umi_eps', 1.6, 0.8],
        ['umi_eta', 2.2, -0.8], ['pherkad', 1.5, -2.4], ['kochab', -2.2, -1.5],
        ['umi_zeta', -2.2, 1.2], ['umi_eps', -1.4, 0.8]
      ]}
    ]
  },
  {
    id: 'Cas', name: 'Cassiopeia', english: 'The Queen', hemisphere: 'North', bestSeason: 'Autumn',
    desc: 'An unmistakable bright "W" (or "M") shining high in the northern Milky Way opposite the Big Dipper. Represents the boastful Queen Cassiopeia seated on her celestial throne.',
    lines: [
      ['caph', 'schedar'], ['schedar', 'tsih'], ['tsih', 'ruchbah'], ['ruchbah', 'segin']
    ],
    forms: [
      // Royal Crown & Throne silhouette around the W
      { closed: true, pts: [
        ['caph', -2.2, 1.8], ['caph', -1.5, -2.5], ['schedar', 0, -2.6],
        ['ruchbah', 0.4, -2.8], ['segin', 2.2, -1.8], ['segin', 1.8, 2.2],
        ['ruchbah', -0.2, 2.8], ['tsih', 0, 3.2], ['schedar', -0.3, 2.2]
      ]}
    ]
  },
  {
    id: 'Cyg', name: 'Cygnus', english: 'The Swan', hemisphere: 'North', bestSeason: 'Summer',
    desc: 'Soaring gracefully along the star-rich Milky Way, Cygnus forms the Northern Cross. Luminous Deneb marks the Swan’s tail, while golden-blue double Albireo gleams at its beak.',
    lines: [
      ['deneb', 'sadr'], ['sadr', 'albireo'],
      ['sadr', 'fawaris'], ['fawaris', 'cyg_iota'],
      ['sadr', 'gienah_cyg'], ['gienah_cyg', 'cyg_zeta']
    ],
    forms: [
      // Outstretched Swan Wings & Neck
      { closed: true, pts: [
        ['deneb', 1.8, 2.2], ['sadr', 2.5, 1.5], ['gienah_cyg', 2.2, 1.8],
        ['cyg_zeta', 2.4, -0.5], ['cyg_zeta', -1.2, -2.2], ['gienah_cyg', -1.8, -2.6],
        ['mid', 'sadr', 'albireo', 1.5, -0.8], ['albireo', 0.8, -1.8], ['albireo', -1.2, -0.8],
        ['mid', 'sadr', 'albireo', -1.5, 0.8], ['fawaris', -2.0, -2.4], ['cyg_iota', -2.6, 0.8],
        ['cyg_iota', 0.5, 2.4], ['fawaris', 0.8, 2.6], ['deneb', -1.8, 2.4]
      ]}
    ]
  },
  {
    id: 'Lyr', name: 'Lyra', english: 'The Lyre', hemisphere: 'North', bestSeason: 'Summer',
    desc: 'A compact, jewel-like summer constellation representing the enchanted harp of Orpheus. Dominated by dazzling blue-white Vega, one of the brightest stars in the sky.',
    lines: [
      ['vega', 'lyr_zeta'], ['lyr_zeta', 'lyr_delta'], ['lyr_delta', 'sulafat'],
      ['sulafat', 'sheliak'], ['sheliak', 'lyr_zeta']
    ],
    forms: [
      // Classical Harp silhouette
      { closed: true, pts: [
        ['vega', -1.8, 1.8], ['vega', 1.8, 1.6], ['lyr_delta', 2.0, 0.6],
        ['sulafat', 1.8, -1.6], ['sheliak', -1.8, -1.8], ['lyr_zeta', -2.0, -0.2]
      ]}
    ]
  },
  {
    id: 'Aql', name: 'Aquila', english: 'The Eagle', hemisphere: 'Equatorial', bestSeason: 'Summer',
    desc: 'Soaring across the summer Milky Way carrying Zeus’s thunderbolts. Spot brilliant Altair closely flanked by Tarazed and Alshain in a crisp, unmistakable straight line.',
    lines: [
      ['tarazed', 'altair'], ['altair', 'alshain'], ['altair', 'aql_delta'],
      ['aql_delta', 'aql_zeta'], ['aql_delta', 'aql_theta'], ['aql_delta', 'aql_lambda']
    ],
    forms: [
      // Eagle wings & tail
      { closed: true, pts: [
        ['tarazed', 0.8, 2.6], ['altair', 2.2, 1.4], ['aql_theta', 2.2, 0.4],
        ['aql_theta', -0.8, -2.6], ['aql_delta', 0.6, -2.5], ['aql_lambda', 1.2, -2.4],
        ['aql_lambda', -2.2, -1.0], ['aql_delta', -2.5, -0.5], ['aql_zeta', -2.4, 1.5],
        ['aql_zeta', 1.2, 2.5]
      ]}
    ]
  },
  {
    id: 'Leo', name: 'Leo', english: 'The Lion', hemisphere: 'Equatorial', bestSeason: 'Spring',
    desc: 'A grand zodiac constellation of spring, easy to spot by the backwards question-mark "Sickle" forming the Lion’s mane and heart (Regulus) and the bright triangle of its hindquarters ending at Denebola.',
    lines: [
      ['regulus', 'eta_leo'], ['eta_leo', 'algieba'], ['algieba', 'adhafera'],
      ['adhafera', 'rasalas'], ['rasalas', 'algenubi'],
      ['algieba', 'zosma'], ['zosma', 'denebola'], ['denebola', 'chertan'],
      ['chertan', 'regulus'], ['zosma', 'chertan']
    ],
    forms: [
      // Crouching Lion profile
      { closed: true, pts: [
        ['algenubi', -2.4, 0.8], ['rasalas', -0.8, 2.8], ['adhafera', 1.2, 2.6],
        ['zosma', 1.0, 2.8], ['denebola', 2.8, 1.2], ['denebola', 1.8, -2.2],
        ['chertan', 0.8, -2.8], ['regulus', 1.0, -3.2], ['regulus', -3.0, -2.4],
        ['eta_leo', -2.6, -0.4], ['algenubi', -2.6, -2.2]
      ]}
    ]
  },
  {
    id: 'Sco', name: 'Scorpius', english: 'The Scorpion', hemisphere: 'South', bestSeason: 'Summer',
    desc: 'One of the few constellations that vividly resembles its namesake! Fiery red Antares glows as the Scorpion’s heart, while a sweeping J-shaped tail curls down to the twin stinger stars Shaula and Lesath.',
    lines: [
      ['acrab', 'dschubba'], ['dschubba', 'fang'], ['dschubba', 'antares'],
      ['antares', 'sco_tau'], ['sco_tau', 'larawag'], ['larawag', 'sco_zeta'],
      ['sco_zeta', 'sco_eta'], ['sco_eta', 'sargas'], ['sargas', 'sco_kappa'],
      ['sco_kappa', 'shaula'], ['shaula', 'lesath']
    ],
    forms: [
      // Curved Scorpion body, pincers & raised stinger
      { closed: true, pts: [
        ['acrab', -2.0, 2.8], ['acrab', 2.2, 2.0], ['antares', 2.6, 1.2],
        ['larawag', 2.4, 1.0], ['sco_eta', 0.5, 2.2], ['sco_kappa', -1.8, 1.8],
        ['lesath', -2.2, 2.4], ['shaula', 2.4, 2.2], ['sco_kappa', 2.5, -1.0],
        ['sargas', 2.4, -2.4], ['sco_eta', 0, -2.6], ['sco_zeta', -2.4, -2.0],
        ['larawag', -2.6, -0.8], ['antares', -2.8, -1.2], ['fang', -2.6, -1.8],
        ['dschubba', -3.0, 0.4]
      ]}
    ]
  },
  {
    id: 'Sgr', name: 'Sagittarius', english: 'The Archer', hemisphere: 'South', bestSeason: 'Summer',
    desc: 'Looking toward Sagittarius means gazing directly into the bustling galactic core of our Milky Way! Its brightest stars form an unmistakable "Teapot" pouring steam into the starry band.',
    lines: [
      ['alnasl', 'kaus_media'], ['kaus_media', 'kaus_borealis'], ['kaus_borealis', 'sgr_phi'],
      ['sgr_phi', 'kaus_media'], ['kaus_media', 'kaus_australis'], ['kaus_australis', 'alnasl'],
      ['kaus_australis', 'ascella'], ['ascella', 'sgr_phi'],
      ['sgr_phi', 'nunki'], ['nunki', 'sgr_tau'], ['sgr_tau', 'ascella']
    ],
    forms: [
      // Drawn Archer's Bow / Teapot silhouette
      { closed: true, pts: [
        ['alnasl', -2.2, 0.6], ['kaus_borealis', 0, 2.6], ['nunki', 2.0, 2.0],
        ['sgr_tau', 2.4, -0.4], ['ascella', 1.8, -2.4], ['kaus_australis', -1.2, -2.6]
      ]}
    ]
  },
  {
    id: 'Tau', name: 'Taurus', english: 'The Bull', hemisphere: 'Equatorial', bestSeason: 'Winter',
    desc: 'Charging across the winter sky just northwest of Orion. Fiery orange Aldebaran shines inside the V-shaped Hyades face, while the glittering Pleiades (Seven Sisters) ride on the Bull’s shoulder.',
    lines: [
      ['elnath', 'ain'], ['ain', 'hyadum1'], ['hyadum1', 'tau_theta'],
      ['tau_theta', 'aldebaran'], ['aldebaran', 'tianguan'],
      ['hyadum1', 'tau_lambda'], ['ain', 'alcyone']
    ],
    forms: [
      // Charging Bull head & sweeping horns
      { closed: true, pts: [
        ['elnath', 1.2, 2.2], ['ain', -1.0, 2.5], ['alcyone', -2.6, 2.4],
        ['alcyone', -2.8, -2.4], ['tau_lambda', -2.4, -2.8], ['hyadum1', 0, -2.8],
        ['aldebaran', 1.4, -2.2], ['tianguan', 2.0, -1.6], ['aldebaran', 1.8, 1.2],
        ['ain', 1.8, 0.8]
      ]}
    ]
  },
  {
    id: 'Gem', name: 'Gemini', english: 'The Twins', hemisphere: 'North', bestSeason: 'Winter',
    desc: 'Two twin stick-figures standing side by side above Orion, crowned by bright golden Pollux and crisp white Castor—representing the mythical brothers Castor and Pollux.',
    lines: [
      ['castor', 'pollux'],
      ['castor', 'mebsuta'], ['mebsuta', 'tejat'],
      ['pollux', 'gem_kappa'], ['pollux', 'wasat'], ['wasat', 'mekbuda'],
      ['mekbuda', 'alhena'], ['wasat', 'gem_xi']
    ],
    forms: [
      // Twin silhouettes standing arm-in-arm
      { closed: true, pts: [
        ['castor', -1.8, 2.2], ['pollux', 2.2, 2.0], ['gem_kappa', 2.4, -1.2],
        ['gem_xi', 2.2, -2.4], ['alhena', -1.6, -2.4], ['tejat', -2.6, -1.4],
        ['mebsuta', -2.4, 1.4]
      ]}
    ]
  },
  {
    id: 'Vir', name: 'Virgo', english: 'The Maiden', hemisphere: 'Equatorial', bestSeason: 'Spring',
    desc: 'The second-largest constellation in the entire sky, anchored by blazing blue-white Spica. Home to the immense Virgo Cluster of thousands of distant galaxies.',
    lines: [
      ['vindemiatrix', 'auva'], ['auva', 'porrima'], ['porrima', 'zavijava'],
      ['porrima', 'spica'], ['auva', 'heze'], ['heze', 'spica'],
      ['heze', 'syrma'], ['syrma', 'vir_mu']
    ],
    forms: [
      { closed: true, pts: [
        ['vindemiatrix', 1.8, 2.6], ['heze', 2.8, 2.4], ['vir_mu', 2.4, 1.6],
        ['vir_mu', 1.2, -2.6], ['spica', 0.4, -3.2], ['porrima', -2.4, -2.8],
        ['zavijava', -2.6, 0.8], ['auva', -2.0, 2.6]
      ]}
    ]
  },
  {
    id: 'CMa', name: 'Canis Major', english: 'The Great Dog', hemisphere: 'South', bestSeason: 'Winter',
    desc: 'Orion’s faithful hunting hound, crowned by Sirius—the brightest star in Earth’s entire night sky. Follow Orion’s Belt downward to the southeast to land straight on Sirius.',
    lines: [
      ['sirius', 'mirzam'], ['sirius', 'muliphein'], ['sirius', 'wezen'],
      ['wezen', 'adhara'], ['wezen', 'aludra'], ['mirzam', 'furud'], ['furud', 'adhara']
    ],
    forms: [
      // Leaping Hound silhouette
      { closed: true, pts: [
        ['sirius', -1.4, 2.8], ['muliphein', 2.2, 2.4], ['wezen', 2.4, 1.2],
        ['aludra', 2.8, -1.2], ['aludra', -0.4, -2.6], ['adhara', -0.8, -2.4],
        ['furud', -2.6, -1.8], ['mirzam', -2.8, 0.8]
      ]}
    ]
  },
  {
    id: 'CMi', name: 'Canis Minor', english: 'The Little Dog', hemisphere: 'Equatorial', bestSeason: 'Winter',
    desc: 'Orion’s smaller companion hound, marked by dazzling Procyon and Gomeisa. Together with Sirius and Betelgeuse, Procyon completes the bright Winter Triangle.',
    lines: [
      ['procyon', 'gomeisa']
    ],
    forms: [
      { closed: true, pts: [
        ['gomeisa', -2.0, 2.2], ['gomeisa', 2.4, 1.6], ['procyon', 2.4, -1.4],
        ['procyon', -1.8, -2.4]
      ]}
    ]
  },
  {
    id: 'Boo', name: 'Boötes', english: 'The Herdsman', hemisphere: 'North', bestSeason: 'Spring',
    desc: 'Shaped like a soaring celestial kite anchored at its base by brilliant orange Arcturus. Trace the curved handle of the Big Dipper to "arc to Arcturus".',
    lines: [
      ['arcturus', 'muphrid'], ['arcturus', 'boo_rho'], ['boo_rho', 'seginus'],
      ['seginus', 'nekkar'], ['nekkar', 'boo_delta'], ['boo_delta', 'izar'], ['izar', 'arcturus']
    ],
    forms: [
      // Kite / Herdsman silhouette
      { closed: true, pts: [
        ['nekkar', 0, 2.6], ['boo_delta', 2.6, 0.8], ['izar', 2.4, -0.8],
        ['arcturus', 1.4, -2.8], ['muphrid', -2.2, -1.6], ['boo_rho', -2.4, 0.2],
        ['seginus', -2.4, 1.2]
      ]}
    ]
  },
  {
    id: 'Peg', name: 'Pegasus', english: 'The Winged Horse', hemisphere: 'North', bestSeason: 'Autumn',
    desc: 'Dominated by the huge, easy-to-spot Great Square of Pegasus (shared with Andromeda’s Alpheratz). Look for Enif marking the flying horse’s outstretched nose.',
    lines: [
      ['markab', 'scheat'], ['scheat', 'alpheratz'], ['alpheratz', 'algenib'], ['algenib', 'markab'],
      ['scheat', 'matar'], ['markab', 'homam'], ['homam', 'biham'], ['biham', 'enif']
    ],
    forms: [
      // Winged Horse body & outstretched neck
      { closed: true, pts: [
        ['alpheratz', 2.0, 2.2], ['algenib', 2.2, -2.2], ['markab', -0.4, -2.8],
        ['biham', 0.4, -2.6], ['enif', -2.4, -1.4], ['enif', -2.0, 2.0],
        ['homam', -1.8, 2.4], ['matar', -2.6, 2.2], ['scheat', 0.4, 2.8]
      ]}
    ]
  },
  {
    id: 'And', name: 'Andromeda', english: 'The Chained Princess', hemisphere: 'North', bestSeason: 'Autumn',
    desc: 'Stretching northeast from the Great Square of Pegasus. Just above bright red giant Mirach lies the breathtaking Andromeda Galaxy (M31)—the most distant object easily visible to the unaided human eye.',
    lines: [
      ['alpheratz', 'and_delta'], ['and_delta', 'mirach'], ['mirach', 'almach'],
      ['mirach', 'and_mu']
    ],
    forms: [
      { closed: true, pts: [
        ['alpheratz', -2.2, 2.2], ['and_mu', -1.8, 3.2], ['almach', 1.8, 2.6],
        ['almach', 2.2, -2.2], ['mirach', 1.6, -2.6], ['and_delta', 1.2, -2.6],
        ['alpheratz', -1.6, -2.2]
      ]}
    ]
  },
  {
    id: 'Per', name: 'Perseus', english: 'The Hero', hemisphere: 'North', bestSeason: 'Autumn',
    desc: 'Set right in the lush winter Milky Way, Perseus holds the winking "Demon Star" Algol (Medusa’s head) and hosts the famous August Perseid meteor shower.',
    lines: [
      ['per_eta', 'per_gamma'], ['per_gamma', 'mirfak'], ['mirfak', 'per_delta'],
      ['per_delta', 'per_eps'], ['per_eps', 'per_zeta'], ['mirfak', 'algol']
    ],
    forms: [
      { closed: true, pts: [
        ['per_eta', -1.8, 2.4], ['per_gamma', 2.4, 2.0], ['per_delta', 2.6, 0.8],
        ['per_eps', 2.4, -0.8], ['per_zeta', 1.8, -2.4], ['per_zeta', -2.0, -1.8],
        ['algol', -2.8, -0.4], ['per_eta', -2.4, -0.6]
      ]}
    ]
  },
  {
    id: 'Aur', name: 'Auriga', english: 'The Charioteer', hemisphere: 'North', bestSeason: 'Winter',
    desc: 'A bold five-sided pentagon high overhead in winter skies, led by brilliant golden Capella. Rich in open star clusters along the northern Milky Way.',
    lines: [
      ['capella', 'menkalinan'], ['menkalinan', 'mahasim'], ['mahasim', 'elnath'],
      ['elnath', 'hassaleh'], ['hassaleh', 'almaaz'], ['almaaz', 'capella']
    ],
    forms: [
      // Charioteer Pentagon / Shield
      { closed: true, pts: [
        ['capella', -0.5, 2.6], ['menkalinan', 2.4, 1.8], ['mahasim', 2.6, -1.2],
        ['elnath', 0.2, -2.6], ['hassaleh', -2.6, -1.4], ['almaaz', -2.4, 1.2]
      ]}
    ]
  },
  {
    id: 'Cru', name: 'Crux', english: 'The Southern Cross', hemisphere: 'South', bestSeason: 'Autumn',
    desc: 'The smallest yet most famous constellation of the southern sky, featured on five national flags. Extend its long axis 4.5× southward from Gacrux through Acrux to locate the South Celestial Pole.',
    lines: [
      ['gacrux', 'acrux'], ['imai', 'mimosa']
    ],
    forms: [
      // Luminous Celestial Cross
      { closed: true, pts: [
        ['gacrux', 0, 2.0], ['mimosa', 1.8, 0.2], ['acrux', 0, -2.0], ['imai', -1.8, -0.2]
      ]}
    ]
  },
  {
    id: 'Cen', name: 'Centaurus', english: 'The Centaur', hemisphere: 'South', bestSeason: 'Spring',
    desc: 'A grand southern constellation wrapping around the Southern Cross. Contains Alpha Centauri—our nearest stellar neighbor—and Omega Centauri, the largest globular cluster in our galaxy.',
    lines: [
      ['rigil_kentaurus', 'hadar'], ['hadar', 'cen_eps'], ['cen_eps', 'muhlifain'],
      ['cen_eps', 'cen_zeta'], ['cen_zeta', 'cen_eta'], ['cen_zeta', 'menkent'],
      ['menkent', 'cen_iota'], ['cen_iota', 'muhlifain']
    ],
    forms: [
      { closed: true, pts: [
        ['cen_iota', -2.2, 2.4], ['menkent', 2.2, 2.4], ['cen_eta', 2.6, 0.2],
        ['rigil_kentaurus', 2.6, -1.8], ['hadar', -1.2, -2.8], ['cen_eps', -2.6, -1.6],
        ['muhlifain', -3.0, 0.2]
      ]}
    ]
  },
  {
    id: 'Car', name: 'Carina', english: 'The Keel', hemisphere: 'South', bestSeason: 'Winter',
    desc: 'Once the keel of the mighty mythical ship Argo Navis, Carina shines with dazzling Canopus—the second-brightest star in Earth’s sky—and the glowing Carina Nebula.',
    lines: [
      ['canopus', 'avior'], ['avior', 'aspidiske'], ['aspidiske', 'car_theta'],
      ['car_theta', 'miaplacidus'], ['miaplacidus', 'avior']
    ],
    forms: [
      // Ship's Keel Hull
      { closed: true, pts: [
        ['canopus', -2.6, 2.0], ['canopus', 2.4, 1.4], ['aspidiske', 1.8, 2.4],
        ['car_theta', 2.6, -0.8], ['miaplacidus', 0.4, -2.6], ['avior', -2.4, -1.8]
      ]}
    ]
  },
  {
    id: 'Dra', name: 'Draco', english: 'The Dragon', hemisphere: 'North', bestSeason: 'Summer',
    desc: 'A vast winding dragon coiling around the North Celestial Pole between the Big and Little Dippers. Its diamond-shaped head sits just north of Hercules, while Thuban served as the North Star when Egypt’s pyramids rose.',
    lines: [
      ['eltanin', 'rastaban'], ['rastaban', 'dra_nu'], ['dra_nu', 'dra_xi'], ['dra_xi', 'eltanin'],
      ['dra_xi', 'dra_delta'], ['dra_delta', 'aldhibah'], ['aldhibah', 'athebyne'],
      ['athebyne', 'dra_iota'], ['dra_iota', 'thuban'], ['thuban', 'dra_kappa'], ['dra_kappa', 'giausar']
    ],
    forms: [
      { closed: false, pts: [
        ['eltanin', 1.5, -1.2], ['rastaban', -1.5, -1.0], ['dra_nu', -1.2, 1.8],
        ['dra_xi', 1.8, 1.4], ['dra_delta', 2.2, 1.0], ['aldhibah', 0, 2.0],
        ['athebyne', -1.8, 1.2], ['dra_iota', -1.8, -1.4], ['thuban', -0.4, -2.0],
        ['dra_kappa', 0, 1.8], ['giausar', -2.2, 0.8]
      ]}
    ]
  },
  {
    id: 'Her', name: 'Hercules', english: 'The Hero', hemisphere: 'North', bestSeason: 'Summer',
    desc: 'Known for its signature four-star "Keystone" high in summer skies. Look along the Keystone’s western edge with binoculars for M13, a breathtaking ball of 300,000 ancient stars.',
    lines: [
      ['her_eta', 'her_zeta'], ['her_zeta', 'her_eps'], ['her_eps', 'her_pi'], ['her_pi', 'her_eta'],
      ['her_zeta', 'kornephoros'], ['her_eps', 'her_delta'], ['her_delta', 'rasalgethi']
    ],
    forms: [
      { closed: true, pts: [
        ['her_eta', -2.4, 2.2], ['her_pi', 2.4, 2.2], ['her_delta', 2.6, -0.4],
        ['rasalgethi', 1.8, -2.4], ['kornephoros', -2.4, -1.6], ['her_zeta', -2.6, 0.4]
      ]}
    ]
  },
  {
    id: 'Oph', name: 'Ophiuchus', english: 'The Serpent Bearer', hemisphere: 'Equatorial', bestSeason: 'Summer',
    desc: 'A huge summer constellation straddling the celestial equator above Scorpius, depicting the ancient healer Asclepius grasping a giant serpent. The Sun passes through Ophiuchus every December!',
    lines: [
      ['rasalhague', 'cebalrai'], ['cebalrai', 'sabik'], ['sabik', 'oph_zeta'],
      ['oph_zeta', 'yed_prior'], ['yed_prior', 'oph_kappa'], ['oph_kappa', 'rasalhague']
    ],
    forms: [
      { closed: true, pts: [
        ['rasalhague', 0, 2.8], ['cebalrai', 2.6, 0.8], ['sabik', 2.4, -2.2],
        ['oph_zeta', -1.2, -2.6], ['yed_prior', -2.8, -0.6], ['oph_kappa', -2.4, 1.6]
      ]}
    ]
  },
  {
    id: 'Ari', name: 'Aries', english: 'The Ram', hemisphere: 'North', bestSeason: 'Autumn',
    desc: 'A compact zodiac constellation marked by a gentle curve of three bright stars—Hamal, Sheratan, and Mesarthim—representing the golden-fleeced Ram of Greek myth.',
    lines: [
      ['mesarthim', 'sheratan'], ['sheratan', 'hamal'], ['hamal', 'ari_41']
    ],
    forms: [
      { closed: true, pts: [
        ['mesarthim', -2.0, -1.8], ['sheratan', -1.6, 2.0], ['hamal', 0.4, 2.6],
        ['ari_41', 2.4, 1.6], ['ari_41', 1.8, -2.0], ['hamal', 0.2, -2.0]
      ]}
    ]
  },
  {
    id: 'Cnc', name: 'Cancer', english: 'The Crab', hemisphere: 'North', bestSeason: 'Spring',
    desc: 'A subtle spring zodiac constellation tucked between Gemini and Leo. Its crowning treasure is the Beehive Cluster (M44), a shimmering swarm of stars visible to the naked eye on clear nights.',
    lines: [
      ['cnc_iota', 'asellus_borealis'], ['asellus_borealis', 'asellus_australis'],
      ['asellus_australis', 'altarf'], ['asellus_australis', 'acubens']
    ],
    forms: [
      { closed: true, pts: [
        ['cnc_iota', 0, 2.2], ['asellus_borealis', 2.4, 0.6], ['acubens', 2.2, -1.8],
        ['asellus_australis', 0, -1.6], ['altarf', -2.4, -1.8], ['asellus_borealis', -2.4, 0.6]
      ]}
    ]
  },
  {
    id: 'Lib', name: 'Libra', english: 'The Scales', hemisphere: 'South', bestSeason: 'Spring',
    desc: 'The only zodiac constellation representing an inanimate object—the golden scales of justice—lying between Virgo and Scorpius. Ancient stargazers once called its stars the claws of the Scorpion.',
    lines: [
      ['zubeneschamali', 'zubenelgenubi'], ['zubenelgenubi', 'zubenelhakrabi'],
      ['zubenelhakrabi', 'zubeneschamali'], ['zubenelgenubi', 'brachium']
    ],
    forms: [
      { closed: true, pts: [
        ['zubeneschamali', 0, 2.6], ['zubenelhakrabi', 2.6, -0.6],
        ['brachium', 0.8, -2.4], ['zubenelgenubi', -2.6, -0.6]
      ]}
    ]
  },
  {
    id: 'Cap', name: 'Capricornus', english: 'The Sea-Goat', hemisphere: 'South', bestSeason: 'Autumn',
    desc: 'Shaped like a broad arrowhead or smiling triangle in the southern autumn sky, depicting the mythical half-goat, half-fish creature of ancient Mesopotamia and Greece.',
    lines: [
      ['algedi', 'dabih'], ['dabih', 'cap_omega'], ['cap_omega', 'cap_zeta'],
      ['cap_zeta', 'nashira'], ['nashira', 'deneb_algedi'], ['deneb_algedi', 'dabih']
    ],
    forms: [
      { closed: true, pts: [
        ['algedi', -2.2, 2.0], ['deneb_algedi', 2.4, 1.8], ['nashira', 1.8, -1.8],
        ['cap_zeta', 0.6, -2.4], ['cap_omega', -1.8, -2.2], ['dabih', -2.4, 0.4]
      ]}
    ]
  },
  {
    id: 'Aqr', name: 'Aquarius', english: 'The Water Bearer', hemisphere: 'Equatorial', bestSeason: 'Autumn',
    desc: 'A sprawling ancient zodiac constellation pouring celestial streams toward Fomalhaut. Look for the neat Y-shaped "Water Jar" asterism near the celestial equator.',
    lines: [
      ['albali', 'sadalsuud'], ['sadalsuud', 'sadalmelik'], ['sadalmelik', 'sadachbia'],
      ['sadachbia', 'aqr_zeta'], ['aqr_zeta', 'aqr_eta'], ['aqr_zeta', 'skat']
    ],
    forms: [
      { closed: true, pts: [
        ['sadalmelik', 0, 2.8], ['aqr_eta', 2.6, 1.4], ['skat', 2.4, -2.2],
        ['skat', -1.6, -2.4], ['albali', -2.4, -1.2], ['sadalsuud', -2.0, 2.2]
      ]}
    ]
  },
  {
    id: 'Psc', name: 'Pisces', english: 'The Fishes', hemisphere: 'Equatorial', bestSeason: 'Autumn',
    desc: 'Two celestial fishes tied together by long starry ribbons meeting at the knot star Alrescha, cradling the Great Square of Pegasus. Contains the March Vernal Equinox point.',
    lines: [
      ['psc_gamma', 'psc_theta'], ['psc_theta', 'psc_iota'], ['psc_iota', 'psc_omega'],
      ['psc_omega', 'alrescha'], ['alrescha', 'alpherg'], ['alpherg', 'psc_tau']
    ],
    forms: [
      // Western Circlet Fish + ribbon + Northern Fish
      { closed: false, pts: [
        ['psc_gamma', -2.2, 0], ['psc_theta', 0, 2.2], ['psc_iota', 1.8, 0.8],
        ['psc_omega', 0, -1.8], ['alrescha', 0.4, -2.0], ['alpherg', 2.0, 0.4], ['psc_tau', -1.6, 2.0]
      ]}
    ]
  },
  {
    id: 'CrB', name: 'Corona Borealis', english: 'The Northern Crown', hemisphere: 'North', bestSeason: 'Summer',
    desc: 'A graceful semicircle of seven jewels suspended between Boötes and Hercules, led by sparkling Alphecca—representing Ariadne’s wedding crown.',
    lines: [
      ['crb_theta', 'nusakan'], ['nusakan', 'alphecca'], ['alphecca', 'crb_gamma'], ['crb_gamma', 'crb_eps']
    ],
    forms: [
      // Delicate Crown Arc
      { closed: true, pts: [
        ['crb_theta', -1.6, 1.8], ['crb_theta', 1.4, 1.6], ['crb_eps', 2.0, 1.8],
        ['crb_eps', 1.6, -1.8], ['alphecca', 0, -2.2], ['nusakan', -2.0, -1.4]
      ]}
    ]
  },
  {
    id: 'Cep', name: 'Cepheus', english: 'The King', hemisphere: 'North', bestSeason: 'Autumn',
    desc: 'Shaped like a child’s drawing of a house with a pointed roof aimed near Polaris. Home to Delta Cephei, the variable star that let astronomers measure distances across the cosmos.',
    lines: [
      ['alderamin', 'alfirk'], ['alfirk', 'errai'], ['errai', 'cep_iota'],
      ['cep_iota', 'delta_cep'], ['delta_cep', 'cep_zeta'], ['cep_zeta', 'alderamin'],
      ['alfirk', 'cep_iota']
    ],
    forms: [
      // Royal Crowned House Silhouette
      { closed: true, pts: [
        ['errai', 0, 2.2], ['cep_iota', 2.4, 0.4], ['delta_cep', 2.2, -2.0],
        ['cep_zeta', -0.4, -2.4], ['alderamin', -2.4, -1.6], ['alfirk', -2.4, 0.6]
      ]}
    ]
  },
  {
    id: 'PsA', name: 'Piscis Austrinus', english: 'The Southern Fish', hemisphere: 'South', bestSeason: 'Autumn',
    desc: 'Drinking the starry stream poured from Aquarius’s jar, this southern constellation is anchored by solitary bright white Fomalhaut.',
    lines: [
      ['fomalhaut', 'psa_eps'], ['psa_eps', 'psa_iota'], ['psa_iota', 'psa_beta'],
      ['psa_beta', 'psa_delta'], ['psa_delta', 'fomalhaut']
    ],
    forms: [
      { closed: true, pts: [
        ['fomalhaut', 2.2, 0.4], ['psa_eps', 0, 2.2], ['psa_iota', -2.4, 0.6],
        ['psa_beta', 0, -2.2], ['psa_delta', 1.6, -1.8]
      ]}
    ]
  },
  {
    id: 'Eri', name: 'Eridanus', english: 'The River', hemisphere: 'South', bestSeason: 'Winter',
    desc: 'A vast celestial river meandering from bright Cursa beside Orion’s foot all the way down to dazzling blue-white Achernar deep in the southern sky.',
    lines: [
      ['cursa', 'zaurak'], ['zaurak', 'rana'], ['rana', 'ran'],
      ['ran', 'eri_tau4'], ['eri_tau4', 'eri_upsilon4'], ['eri_upsilon4', 'acamar'], ['acamar', 'achernar']
    ],
    forms: [
      { closed: false, pts: [
        ['cursa', 1.5, 1.2], ['zaurak', -1.8, 1.2], ['rana', 0, 1.6],
        ['ran', -1.8, 0], ['eri_tau4', -2.0, -1.2], ['eri_upsilon4', 2.0, 0.8],
        ['acamar', -1.5, -1.4], ['achernar', 0, -2.2]
      ]}
    ]
  }
];

/** Compute constellation centroids and resolved celestial silhouette coordinates */
export const CONSTELLATIONS = RAW_CONSTELLATIONS.map(c => {
  const starIds = new Set();
  for (const [a, b] of c.lines) {
    starIds.add(a);
    starIds.add(b);
  }
  const stars = [...starIds].map(id => STAR_MAP[id]).filter(Boolean);

  // Spherical unit-vector average for exact centroid (no RA 0h/24h wraparound bug!)
  let sx = 0, sy = 0, sz = 0;
  for (const s of stars) {
    const raRad = (s.ra * 15 * Math.PI) / 180;
    const decRad = (s.dec * Math.PI) / 180;
    sx += Math.cos(decRad) * Math.cos(raRad);
    sy += Math.cos(decRad) * Math.sin(raRad);
    sz += Math.sin(decRad);
  }
  const len = Math.hypot(sx, sy, sz) || 1;
  const centerDec = (Math.asin(sz / len) * 180) / Math.PI;
  let centerRa = ((Math.atan2(sy, sx) * 180) / Math.PI) / 15;
  if (centerRa < 0) centerRa += 24;

  const resolvedForms = (c.forms || []).map(f => ({
    closed: f.closed,
    pts: f.pts.map(resolvePoint)
  }));

  return {
    ...c,
    starIds: [...starIds],
    ra: centerRa,
    dec: centerDec,
    forms: resolvedForms
  };
});

export const CONSTELLATION_MAP = Object.fromEntries(CONSTELLATIONS.map(c => [c.id, c]));
