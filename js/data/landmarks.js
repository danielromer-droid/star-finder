/**
 * Star Finder — 3D Planetary Surface Landmarks & Deep-Space Mission Orbiters
 * Authentic IAU selenographic (Moon) and areographic (Mars) coordinates matching
 * standard [-180..+180] equirectangular surface maps, plus active spacecraft orbiters.
 */

export const BODY_LANDMARKS = {
  moon: [
    {
      id: 'apollo-11',
      name: 'APOLLO 11',
      sub: 'Sea of Tranquility · 1969',
      lat: 0.674,
      lon: 23.473,
      kind: 'historic',
      color: '#ffd166'
    },
    {
      id: 'apollo-15',
      name: 'APOLLO 15',
      sub: 'Hadley–Apennine · 1971',
      lat: 26.132,
      lon: 3.634,
      kind: 'historic',
      color: '#ffd166'
    },
    {
      id: 'apollo-17',
      name: 'APOLLO 17',
      sub: 'Taurus–Littrow · 1972',
      lat: 20.191,
      lon: 30.772,
      kind: 'historic',
      color: '#ffd166'
    },
    {
      id: 'artemis-sp',
      name: 'ARTEMIS SOUTH POLE',
      sub: 'Shackleton Rim · Planned',
      lat: -88.5,
      lon: 0.0,
      kind: 'active',
      color: '#38e8a8'
    },
    {
      id: 'tycho',
      name: 'TYCHO CRATER',
      sub: '85 km Ray Crater',
      lat: -43.31,
      lon: -11.36,
      kind: 'feature',
      color: '#9ec5ff'
    },
    {
      id: 'copernicus',
      name: 'COPERNICUS',
      sub: '93 km Impact Crater',
      lat: 9.62,
      lon: -20.08,
      kind: 'feature',
      color: '#9ec5ff'
    }
  ],

  mars: [
    {
      id: 'perseverance',
      name: 'PERSEVERANCE',
      sub: 'Jezero Crater · NASA Active',
      lat: 18.38,
      lon: 77.58,
      kind: 'active',
      color: '#38e8a8'
    },
    {
      id: 'curiosity',
      name: 'CURIOSITY',
      sub: 'Gale Crater · NASA Active',
      lat: -4.59,
      lon: 137.44,
      kind: 'active',
      color: '#38e8a8'
    },
    {
      id: 'olympus-mons',
      name: 'OLYMPUS MONS',
      sub: '21.9 km Shield Volcano',
      lat: 18.65,
      lon: -133.8,
      kind: 'feature',
      color: '#ffb77a'
    },
    {
      id: 'valles-marineris',
      name: 'VALLES MARINERIS',
      sub: '4,000 km Tectonic Canyon',
      lat: -13.9,
      lon: -59.2,
      kind: 'feature',
      color: '#ffb77a'
    },
    {
      id: 'insight',
      name: 'INSIGHT',
      sub: 'Elysium Planitia · Seismic',
      lat: 4.5,
      lon: 135.62,
      kind: 'historic',
      color: '#ffd166'
    }
  ]
};

export const BODY_ORBITERS = {
  moon: [
    { name: 'LRO · NASA', r: 1.14, incDeg: 88, speed: 0.44, phase: 0.6, color: '#58b4ff' },
    { name: 'CHANDRAYAAN-2', r: 1.22, incDeg: 84, speed: 0.36, phase: 2.5, color: '#ffad5a' },
    { name: 'CAPSTONE · ARTEMIS', r: 1.42, incDeg: 78, speed: 0.22, phase: 4.3, color: '#38e8a8' }
  ],
  mars: [
    { name: 'MRO · NASA', r: 1.15, incDeg: 92, speed: 0.42, phase: 0.9, color: '#58b4ff' },
    { name: 'MAVEN', r: 1.34, incDeg: 75, speed: 0.27, phase: 2.8, color: '#38e8a8' },
    { name: 'MARS EXPRESS · ESA', r: 1.26, incDeg: 86, speed: 0.32, phase: 4.7, color: '#ffd166' }
  ],
  sun: [
    { name: 'PARKER SOLAR PROBE', r: 1.38, incDeg: 18, speed: 0.46, phase: 0.5, color: '#fc3d21' },
    { name: 'SOLAR ORBITER · ESA', r: 1.72, incDeg: 32, speed: 0.25, phase: 2.6, color: '#58b4ff' },
    { name: 'STEREO-A · NASA', r: 2.08, incDeg: 8, speed: 0.16, phase: 4.5, color: '#38e8a8' }
  ]
};
