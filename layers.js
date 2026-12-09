const LAYERS = {
  coastline: {
    name: 'Coastlines',
    type: 'vector',
    file: 'data/coastlines_50m.geojson',
    color: 'rgba(255, 255, 255, 0.85)',
    stroke: 0.75,
    altitude: 0.002,
    visible: false
  },
  NL: {
    name: 'Netherlands',
    type: 'polygon',
    file: 'data/NL6.geojson',
    color: 'rgba(255, 255, 255, 0.85)',
    rgb: '255, 255, 255',
    defaultOpacity: 0.85,
    opacity: 0.85,
    altitude: 0.001,
    visible: true
  },
  cable: {
    name: 'Submarine Cables',
    type: 'vector',
    file: 'data/Global_Submarine_Cables.geojson',
    color: 'rgba(0, 255, 0, 0.85)',
    stroke: 0.4,
    altitude: 0.003,
    visible: false
  },
  soy: {
    name: 'Soy Croplands',
    type: 'raster',
    file: 'data/soy_croplands.png',
    color: '#ff0000',      // Swatch color in the UI legend
    opacity: 0.85,         // Overlay transparency (0 to 1)
    altitude: 0.001,       // Floating height above the base sphere (radius = 100 + altitude * 100)
    visible: false
  },
  pig_farms: {
    name: 'Farm Pig Population',
    type: 'point',
    file: 'data/pig_farms_NL.geojson', // Exact filename in data/
    color: '#ff0000',
    heightProp: 'animal_count',            // Exact attribute column name from QGIS
    heightMin: 0.0001,                       // Shortest spike height (globe radius units)
    heightMax: 0.005,                       // Tallest spike height (0.45 = 45% of globe radius)
    heightDomain: [1, 5000],               // Adjust [minCount, maxCount] to your dataset
    radius: 0.005,                          // Thickness of each vertical spike
    altitude: 0.002,                       // Base elevation on the globe surface
    visible: false
  },
  sediment: {
    name: 'Sediment',
    type: 'raster',
    file: 'data/sediment.png',
    bounds: [3.0445524161859741, 50.6677696521087668, 7.2775446816658151, 53.6120770323281022],
    color: '#0033ff',
    opacity: 0.5,
    altitude: 0.0015,
    visible: false
  },
  rivers: {
    name: 'Rivers (Discharge)',
    type: 'vector',
    batched: true,              // Renders as 1 single merged 3D ribbon mesh (60fps)
    file: 'data/rivers_small.geojson',
    color: '#0033ff',
    strokeProp: 'DIS_AV_CMS',   // Exact attribute column name from QGIS
    strokeMin: 0.1,             // Line thickness for smallest streams
    strokeMax: 5,             // Line thickness for largest rivers
    strokeDomain: [10, 100000], // [minDischarge, maxDischarge] in your dataset
    altitude: 0.0015,
    visible: false
  },
  Peat_Netherlands: {
    name: 'Peat Netherlands',
    type: 'raster',
    file: 'data/peat_NL.png',
    bounds: [3.0445524161859741, 50.6677696521087668, 7.2775446816658151, 53.6120770323281022],
    color: '#ffee03',
    opacity: 0.9,
    altitude: 0.0016,
    visible: false
  },
  Peat_World: {
    name: 'Peat World',
    type: 'raster',
    file: 'data/peat_global_small.png',
    bounds: [-179.7662428159999877, -74.3428094009999825, 179.7333931120000159, 78.3225134054180927],
    color: '#ffee03',
    opacity: 0.9,
    altitude: 0.0017,
    visible: false
  },
};
