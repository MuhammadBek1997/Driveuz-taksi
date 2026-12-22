// Oddiy: OpenFreeMap bright — ko‘cha/yorliqlar aniqroq.
export const STREET_STYLE = 'https://tiles.openfreemap.org/styles/bright'

// Hybrid: Esri sputnik + OpenFreeMap yo‘l/nomlar.
export const HYBRID_STYLE = {
  version: 8 as const,
  name: 'DriveUz Hybrid',
  sources: {
    esri: {
      type: 'raster' as const,
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© Esri',
    },
    openmaptiles: {
      type: 'vector' as const,
      url: 'https://tiles.openfreemap.org/planet',
    },
  },
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  layers: [
    {
      id: 'satellite',
      type: 'raster' as const,
      source: 'esri',
    },
    {
      id: 'highway-casing',
      type: 'line' as const,
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: [
        'all',
        ['==', '$type', 'LineString'],
        ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'],
      ],
      paint: {
        'line-color': '#ffffff',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.2, 16, 8],
        'line-opacity': 0.85,
      },
      layout: {
        'line-cap': 'round' as const,
        'line-join': 'round' as const,
      },
    },
    {
      id: 'highway',
      type: 'line' as const,
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: [
        'all',
        ['==', '$type', 'LineString'],
        ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'],
      ],
      paint: {
        'line-color': '#1F2937',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 16, 4.5],
        'line-opacity': 0.95,
      },
      layout: {
        'line-cap': 'round' as const,
        'line-join': 'round' as const,
      },
    },
    {
      id: 'place-label',
      type: 'symbol' as const,
      source: 'openmaptiles',
      'source-layer': 'place',
      minzoom: 11,
      layout: {
        'text-field': ['coalesce', ['get', 'name:uz'], ['get', 'name:ru'], ['get', 'name']],
        'text-size': ['interpolate', ['linear'], ['zoom'], 11, 11, 16, 16],
        'text-font': ['Noto Sans Regular'],
        'text-max-width': 8,
      },
      paint: {
        'text-color': '#ffffff',
        'text-halo-color': 'rgba(0,0,0,0.75)',
        'text-halo-width': 1.4,
      },
    },
  ],
}
