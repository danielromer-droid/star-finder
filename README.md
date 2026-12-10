# STAR FINDER

A free, open-source, offline-ready **NASA-inspired night sky constellation finder and 3D Earth-to-Galaxy space travel explorer** built for iPhone (Safari PWA) and hosted free on **GitHub Pages**.

**Live App:** [https://danielromer-droid.github.io/star-finder/](https://danielromer-droid.github.io/star-finder/)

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
- **Full Screen Mode:** One-tap Full Screen toggle in the top header (`F` shortcut, `H` to hide HUD for pure unobstructed cosmos) with automatic edge-to-edge Full Screen immersion fallback on iPhone Safari.
- **Point at the Sky (iPhone Compass & Gyroscope):** Full 3D quaternion orientation engine with iOS Safari `DeviceOrientationEvent` permission and `webkitCompassHeading` alignment—no gimbal lock when pointing straight overhead.
- **Constellation Shapes, Forms & Lines:** 36 major Northern, Equatorial, and Southern Hemisphere constellations with accurate J2000 star-to-star stick figures and celestial-anchored silhouette forms.
- **Live AR Camera Overlay:** Toggle your iPhone’s rear camera to overlay stars, constellation lines, and forms directly onto the real night sky.
- **Unified Search & Guide Arrow:** Search any star, constellation, planet, or 3D galaxy—follow the directional guide chevron in Live Sky mode or warp straight to any planet or galaxy in 3D Space mode.
- **100% Free & Offline-Ready:** Zero external JS dependencies, zero subscriptions, all planetary textures and app assets cached locally via Service Worker for stargazing under dark skies without cell service.

## How to Install on Your iPhone (Free)

1. Open **[https://danielromer-droid.github.io/star-finder/](https://danielromer-droid.github.io/star-finder/)** in **Safari** on your iPhone.
2. Tap the **Share** button (square with upward arrow) at the bottom of Safari.
3. Scroll down and tap **Add to Home Screen**, then tap **Add**.
4. Open **STAR FINDER** from your Home Screen and choose **Launch 3D Space Travel** or **Point at the Sky (Compass & GPS)**.

## Imagery Credits

- Earth day & night global maps: **NASA Earth Observatory** (Blue Marble Next Generation & Black Marble).
- Solar, Lunar, and Planetary surface maps: **NASA / JPL / SDO / LRO** and **Solar System Scope** (CC BY 4.0).
