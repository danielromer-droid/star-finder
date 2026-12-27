# STAR FINDER

A free, open-source, offline-ready **NASA-inspired night sky constellation finder and 3D Earth-to-Galaxy space travel explorer** built for iPhone (Safari PWA) and hosted free on **GitHub Pages**.

**Live App:** [https://starslive.uk/](https://starslive.uk/)

## Features

- **NASA-Inspired Identity & Telemetry UI:** Custom NASA Mission Blue insignia emblem with Vermilion aerodynamic vector chevron, NASA Worm-inspired geometric logotype, and **Orbitron** + **IBM Plex Sans** + **IBM Plex Mono** mission control typography.
- **3D Space Travel (Earth → Solar System → Milky Way → Galaxy to Galaxy):**
  - **Real 3D NASA Planetary Imagery (Click & Zoom):** Every Solar System world (**Sun, Mercury, Venus, Earth, Moon, Mars, Jupiter, Saturn, Uranus, and Neptune**) renders via native zero-dependency WebGL with real equirectangular photographic surface maps—including **NASA Blue Marble Day + Black Marble Night city lights** across Earth's solar terminator, animated **NASA SDO solar photosphere**, **NASA LRO lunar craters** with Earthrise, and **3D depth-tested Saturn & Uranus rings** with Cassini Division and planetary ring shadow. Click any planet, Moon, or Sun—or zoom continuously into low orbital altitude—to spin and inspect it in crisp 3D.
  - Pinch/scroll or jump smoothly across continuous logarithmic cosmic scales: **Low Planetary Orbit → Solar System** (all orbiting worlds with live sun-facing WebGL lighting & asteroid belt) → **Local Stars & Orion Nebula** → **Milky Way Galaxy** (with a live *"Solar System — You Are Here"* marker) → **Local Group & Deep Universe**.
  - **Fly from Galaxy to Galaxy** across 12 unique 3D volumetric galaxies (**Milky Way, Large Magellanic Cloud, Andromeda M31, Triangulum M33, Bode's M81, Cigar M82, Centaurus A, Black Eye M64, Pinwheel M101, Whirlpool M51, Sombrero M104, and Virgo A / M87**) with relativistic warp-flight trails and interactive NASA Mission Dossier panels.
- **Live GPS Geolocation & Real-Time Planetary Tracking:**
  - Tap the **GPS Crosshair** (`📍`) to lock onto your live coordinates (with offline privacy-preserving nearest-city naming—zero external tracking requests).
  - Pins a pulsing live radar beacon directly onto your exact sub-pixel coordinates on the **3D Earth** with a **real-time UTC solar day/night terminator** (showing live daylight, twilight, or glowing NASA Black Marble city lights right where you live).
  - Syncs **The Moon** to tonight’s real hemisphere-accurate lunar phase, aligns all 8 planets in the **3D Solar System** to their exact live heliocentric orbits, highlights worlds **Visible Above Your Horizon Now**, and lets you tap **Find in My Sky** from any 3D planet to launch the Live Sky compass guide.
- **Orbital Radar & Tonight's Sky Intelligence Hub:**
  - **Live Daily Space Photography (`Live Pics` & 3D Dossiers):**
    - **The Sun (Live ~15 min):** Real-time **NASA SDO** photography across 6 wavelengths (`AIA 171 Å`, `304 Å`, `193 Å`, `131 Å`, `HMI Sunspots`, `HMI Magnetogram`) plus **ESA/NASA SOHO LASCO C3** live CME coronagraph.
    - **Earth (Live ~10 min & Daily):** Real-time **NOAA GOES-19 & GOES-18** GeoColor Full Disk plus daily **NASA DSCOVR EPIC** sunlit Earth images from 1.5M km at L1.
    - **The Moon (Hourly):** Real-time hourly **NASA SVS Dial-a-Moon** LRO renders matching tonight’s exact phase & libration.
    - **Mars (NASA Rovers & Global):** Latest **NASA JPL Perseverance** (Jezero Crater) and **Curiosity** (Gale Crater) surface photography plus Viking global Mars mosaic.
    - **Planets & Lightbox:** Real official **JWST**, **NASA Juno**, **Hubble**, **Cassini**, **MESSENGER**, **Magellan**, and **Voyager 2** photography for Mercury, Venus, Jupiter, Saturn, Uranus, and Neptune, with full-screen zoomable lightbox and offline fallback.
  - **Live Satellites & Pass Countdowns:** Real-time J2 Keplerian tracking around 3D Earth for **ISS (`#25544`)**, **Tiangong (`#48274`)**, and **Hubble (`#20580`)** (auto-upgraded with live CelesTrak GP JSON & WhereTheISS feeds with instant offline fallback), toggleable **Starlink LEO** (48-sat 6-plane shell) and **GPS & Galileo MEO** (42-sat navigation shells), clickable 3D satellite dossiers, live **24-hour overhead pass predictions with a ticking countdown**, plus one-tap **Track in 3D** and **Point at Sky**.
  - **3D Surface Landmarks & Deep-Space Orbiters:** Sub-pixel surface pins on **3D Moon** (Apollo 11/15/17, Artemis South Pole, Tycho, Copernicus + `LRO`, `Chandrayaan-2`, `CAPSTONE`), **3D Mars** (Perseverance at Jezero, Curiosity at Gale, Olympus Mons, Valles Marineris, InSight + `MRO`, `MAVEN`, `Mars Express`), and **3D Sun** (`Parker Solar Probe`, `Solar Orbiter`, `STEREO-A`).
  - **Tonight's Sky & Planet Light-Time Telemetry:** Exact local **Sunrise/Sunset & Moonrise/Moonset**, active & upcoming **Meteor Showers** with one-tap **Find Radiant in Live Sky**, real-time **Light-Travel Time** (`1.3s` Moon, `8m` Sun, `4m–4h` planets) in every dossier and table, and upcoming **Solar & Lunar Eclipses (2027–2028)**.
  - **Live Space Weather & Aurora Oval:** Real-time **NOAA SWPC** Planetary Kp-Index gauge (`0–9`, `G0 Quiet`–`G5 Extreme`), solar wind speed, GOES X-ray flare class, personalized **Aurora visibility forecast** for your GPS latitude, and live **NOAA SWPC Ovation Aurora Oval** map.
  - **OLED Pure-Black Dark-Sky Mode & Version Check:** True `#000000` canvas & glass UI toggle plus visible **Mission Software version (`v1.20`)** and one-tap **Check & Apply Latest Update** inside Mission Settings.
- **Full Screen Mode:** One-tap Full Screen toggle in the top header (`F` shortcut, `H` to hide HUD for pure unobstructed cosmos) with automatic edge-to-edge Full Screen immersion fallback on iPhone Safari.
- **Point at the Sky (iPhone Compass & Gyroscope):** Full 3D quaternion orientation engine with iOS Safari `DeviceOrientationEvent` permission and `webkitCompassHeading` alignment—no gimbal lock when pointing straight overhead.
- **Constellation Shapes, Forms & Lines:** 36 major Northern, Equatorial, and Southern Hemisphere constellations with accurate J2000 star-to-star stick figures and celestial-anchored silhouette forms.
- **Live AR Camera Overlay:** Toggle your iPhone’s rear camera to overlay stars, constellation lines, and forms directly onto the real night sky.
- **Unified Search & Guide Arrow:** Search any star, constellation, planet, live space station (ISS, Tiangong, Hubble), or 3D galaxy—follow the directional guide chevron in Live Sky mode or warp straight to any target in 3D Space mode.
- **100% Free & Offline-Ready:** Zero external JS dependencies, zero subscriptions, all planetary textures and app assets cached locally via Service Worker for stargazing under dark skies without cell service.

## How to Install on Your iPhone (Free)

1. Open **[https://starslive.uk/](https://starslive.uk/)** in **Safari** on your iPhone.
2. Tap the **Share** button (square with upward arrow) at the bottom of Safari.
3. Scroll down and tap **Add to Home Screen**, then tap **Add**.
4. Open **STAR FINDER** from your Home Screen and choose **Launch 3D Space Travel** or **Point at the Sky (Compass & GPS)**.

## More Free Live Websites

Explore our other free live trackers, media, sports, and language apps:

- **[SkyTrace](https://skytrace.cc/)** — Free live flight tracker map worldwide
- **[BoatLive](https://boatlive.uk/)** — Live ship tracker & AIS maritime map
- **[TrainLive](https://trainlive.cc/)** — Live train map of Europe & the UK
- **[WattCAST](https://wattcast.com/)** — Free live TV, national radio, webcams & world newspapers
- **[Anglozone](https://anglozone.com/)** — Free English, French, Spanish, German & Italian language learning
- **[YepFootball](https://yepfootball.com/)** — Live football scores, fixtures, tables & highlights
- **[YepTennis](https://yeptennis.com/)** — Live tennis scores, ATP & WTA rankings, Grand Slams & highlights

## Imagery Credits

- Earth day & night global maps: **NASA Earth Observatory** (Blue Marble Next Generation & Black Marble).
- Solar, Lunar, and Planetary surface maps: **NASA / JPL / SDO / LRO** and **Solar System Scope** (CC BY 4.0).
