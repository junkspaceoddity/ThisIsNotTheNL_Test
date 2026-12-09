let globeDivWidth = document.getElementById("globe").clientWidth;

// 1. Initialize globe
const world = Globe({waitForGlobeReady:true, animateIn:false})
  .width(globeDivWidth)
  .backgroundColor('#0a0a0c')
  .globeImageUrl('data/GRAY_50M_SR_OB.jpg')
  .showAtmosphere(false)
  .showGraticules(false)
  (document.getElementById('globe'));

world.renderer().setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

// 2. Configure the globe's built-in sphere material
const sphereMaterial = world.globeMaterial();
sphereMaterial.color.set('#ffffff');
sphereMaterial.transparent = true;
sphereMaterial.opacity = 0;
sphereMaterial.depthWrite = false;

// 2b. Set initial camera position and entry transition speed
world.pointOfView(
  { lat: 52.0, lng: 5.5, altitude: 0.1 }, // Target coordinates & zoom height
  0                                    // Transition duration in milliseconds (0 = instant)
);

// 2c. Configure idle auto-rotation that yields to mouse interaction
const controls = world.controls();
controls.autoRotate = false;
controls.autoRotateSpeed = 0.3;

setTimeout(() => {
    controls.autoRotate = true;
    world.pointOfView({ lat: 0.0, lng: 0.0, altitude: 2.0}, 8000);
    //from here: fading out the NL polygon
    const fadeStart = performance.now ();
    const fadeDuration = 4000;
    function fadeStep (now){
      const progress = Math.min((now - fadeStart) / fadeDuration, 1); // calculate how far the fade has progressed from 0 to 1; capped at 1
      LAYERS.NL.opacity = LAYERS.NL.defaultOpacity * (1 - progress); //scales down default opacity based on progression ie. if progress = 0, then LAYERS.NL.opacity = 0.425 bc defaultOpacity = 0.85
      world.polygonCapColor(world.polygonCapColor()); // retrieves accessor function and passes right back to polygonCapColor to re-run colour function without rebuilding 3D geometry
      if (progress < 1) {
        requestAnimationFrame(fadeStep); //calls function until progress < 1 (60 times a second)
      }
      if (progress === 1) {
        setLayerVisibility (LAYERS.NL, false); // once progress === 1, makes NL invisible, also dims it in the sidebar
      }
    }
    requestAnimationFrame(fadeStep); // kicks off frame 1 of fadeStep function
  }, 10000)
  
setTimeout(() => {
  function sidebar_l_expand() {
      document.getElementById("sidebar_l").classList.toggle("container_sidebar_l_expanded");
      document.getElementById("sidebar_l_content").classList.toggle("container_sidebar_l_content_expanded");
      document.getElementById("sidebar_l_strip").classList.toggle("container_sidebar_strip_expanded");
  }
    sidebar_l_expand ();
}, 18000)

let resumeTimer;

controls.addEventListener('start', () => {
  clearTimeout(resumeTimer);
  controls.autoRotate = false;
});

controls.addEventListener('end', () => {
  resumeTimer = setTimeout(() => {
    controls.autoRotate = true;
  }, 4000);
});

// 3a. Helper to extract lines and attach their style config directly
function extractLines(geojson, cfg) {
  if (!geojson || !geojson.features) return [];
  return geojson.features.flatMap(f => {
    if (!f.geometry) return [];
    const coordsList =
      f.geometry.type === 'LineString' ? [f.geometry.coordinates] :
      f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
    return coordsList.map(coords => ({
      cfg,
      //carry QGIS discharge value
      props: f.properties || {},
      // Embed the layer's altitude directly as the 3rd value [lng, lat, alt] of each point
      coords: coords.map(p => [p[0], p[1], cfg.altitude])
    }));
  });
}

//3b. Helper to extract polygons (mirror of helper 3a)

function extractPolygons(geojson, cfg) {
  if (!geojson || !geojson.features) return [];
  return geojson.features.map(f => ({...f, cfg}));
}

// 4. Separate standard vectors, batched vectors, and raster layers from layers.js
const standardVectorLayers = Object.values(LAYERS).filter(cfg => cfg.type === 'vector' && !cfg.batched);
const batchedVectorLayers  = Object.values(LAYERS).filter(cfg => cfg.type === 'vector' && cfg.batched);
const pointLayers          = Object.values(LAYERS).filter(cfg => cfg.type === 'point');
const rasterLayers         = Object.values(LAYERS).filter(cfg => cfg.type === 'raster');
const arcLayers            = Object.values(LAYERS).filter(cfg => cfg.type === 'arc');
const polygonLayers        = Object.values(LAYERS).filter(cfg => cfg.type === 'polygon')

//river discharge stroke visualisation
function getLineStroke(d) {
  const { cfg, props } = d;
  if (!cfg.strokeProp || props[cfg.strokeProp] == null) {
    return cfg.stroke ?? 1.0;
  }
  const [minVal, maxVal] = cfg.strokeDomain;
  const raw = Math.max(minVal, Math.min(maxVal, Number(props[cfg.strokeProp])));
  // Square-root normalization keeps tributaries legible alongside major trunks
  const t = Math.sqrt((raw - minVal) / (maxVal - minVal));
  return cfg.strokeMin + t * (cfg.strokeMax - cfg.strokeMin);
}

let allLines = [];
let allPoints = [];
let allArcs = [];
let allPolygons = [];

// 4a. Fetch and render all vector GeoJSON layers
Promise.all(
  standardVectorLayers.map(cfg =>
    fetch(cfg.file)
      .then(res => res.json())
      .then(geojson => extractLines(geojson, cfg))
  )
).then(results => {
   allLines = results.flat();

  world
    .pathsData(allLines.filter(d => d.cfg.visible))
    .pathPoints(d => d.coords)
    .pathPointLat(p => p[1])
    .pathPointLng(p => p[0])
    .pathPointAlt(p => p[2])
    .pathColor(d => d.cfg.visible ? d.cfg.color : 'rgba(0,0,0,0)')
    .pathStroke(getLineStroke)
    .pathTransitionDuration(0)
    .pathResolution(5);
});

// Scale point attribute (e.g., animal_count) to radial spike height
function getPointAltitude(d) {
  const { cfg, props } = d;
  if (!cfg.heightProp || props[cfg.heightProp] == null || !cfg.heightDomain) {
    return cfg.heightMin ?? 0.05;
  }
  const val = Number(props[cfg.heightProp]);
  if (!Number.isFinite(val)) return cfg.heightMin ?? 0.05;

  const [minVal, maxVal] = cfg.heightDomain;
  const clamped = Math.max(minVal, Math.min(maxVal, val));
  // Square-root scaling keeps smaller counts visible alongside large peaks
  const t = Math.sqrt((clamped - minVal) / (maxVal - minVal));
  return cfg.heightMin + t * (cfg.heightMax - cfg.heightMin);
}

// 4b. Mount each PNG raster layer (global or regional bounding-box patch)
world.onGlobeReady(() => {
  let earthMesh = null;
  world.scene().traverse(obj => {
    if (obj.isMesh && obj.material === sphereMaterial) {
      earthMesh = obj;
    }
  });

  if (!earthMesh) return;

  const TextureClass = sphereMaterial.map.constructor;
  const MaterialClass = sphereMaterial.constructor;
  const SphereGeomClass = earthMesh.geometry.constructor;
  const MeshClass = earthMesh.constructor;

  const BufferGeomClass = earthMesh.geometry.constructor.__proto__; // Three.js BufferGeometry
  const Float32AttrClass = earthMesh.geometry.attributes.position.constructor;
  const BasicMatClass = sphereMaterial.constructor;

  // Helper: convert [lng, lat, alt] to Globe.gl 3D [x, y, z] coordinates
  function lngLatAltToXYZ(lng, lat, alt) {
    const r = 100 * (1 + alt);
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lng + 180) * (Math.PI / 180);
    return [
      -r * Math.sin(phi) * Math.cos(theta),
       r * Math.cos(phi),
       r * Math.sin(phi) * Math.sin(theta)
    ];
  }

  // 4c. Build a single merged 3D ribbon mesh for each heavy batched vector layer
  batchedVectorLayers.forEach(cfg => {
    fetch(cfg.file)
      .then(res => res.json())
      .then(geojson => {
        const lines = extractLines(geojson, cfg);
        const positions = [];

        lines.forEach(line => {
          const pts = line.coords;
          if (pts.length < 2) return;

          // Scale stroke width into globe world units (1 unit ≈ 63.7 km)
          const halfWidth = getLineStroke(line) * 0.08;

          // Precompute 3D surface points
          const xyz = pts.map(p => lngLatAltToXYZ(p[0], p[1], p[2]));

          // Build left/right ribbon vertices along the polyline
          const leftPts = [];
          const rightPts = [];

          for (let i = 0; i < xyz.length; i++) {
            const curr = xyz[i];
            const prev = xyz[Math.max(0, i - 1)];
            const next = xyz[Math.min(xyz.length - 1, i + 1)];

            // Tangent vector along river flow (next - prev)
            let tx = next[0] - prev[0];
            let ty = next[1] - prev[1];
            let tz = next[2] - prev[2];
            const tLen = Math.hypot(tx, ty, tz) || 1;
            tx /= tLen; ty /= tLen; tz /= tLen;

            // Outward surface normal (normalized curr position)
            const nLen = Math.hypot(curr[0], curr[1], curr[2]) || 1;
            const nx = curr[0] / nLen;
            const ny = curr[1] / nLen;
            const nz = curr[2] / nLen;

            // Side vector = tangent × normal (perpendicular to river, tangent to globe)
            let sx = ty * nz - tz * ny;
            let sy = tz * nx - tx * nz;
            let sz = tx * ny - ty * nx;
            const sLen = Math.hypot(sx, sy, sz) || 1;
            sx /= sLen; sy /= sLen; sz /= sLen;

            leftPts.push([
              curr[0] + sx * halfWidth,
              curr[1] + sy * halfWidth,
              curr[2] + sz * halfWidth
            ]);
            rightPts.push([
              curr[0] - sx * halfWidth,
              curr[1] - sy * halfWidth,
              curr[2] - sz * halfWidth
            ]);
          }

          // Emit 2 triangles per segment into the flat positions array
          for (let i = 0; i < xyz.length - 1; i++) {
            const l0 = leftPts[i],     r0 = rightPts[i];
            const l1 = leftPts[i + 1], r1 = rightPts[i + 1];

            positions.push(
              l0[0], l0[1], l0[2],
              r0[0], r0[1], r0[2],
              l1[0], l1[1], l1[2],

              r0[0], r0[1], r0[2],
              r1[0], r1[1], r1[2],
              l1[0], l1[1], l1[2]
            );
          }
        });

        const geom = new BufferGeomClass();
        geom.setAttribute('position', new Float32AttrClass(new Float32Array(positions), 3));

        // Parse rgba(...) or hex color + opacity cleanly
        const mat = new BasicMatClass({
          color: '#50b4ff',
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          side: 2
        });

        // If cfg.color is an rgba string like 'rgba(80, 180, 255, 0.85)', apply its RGB & alpha
        const rgbaMatch = cfg.color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (rgbaMatch) {
          mat.color.setRGB(
            Number(rgbaMatch[1]) / 255,
            Number(rgbaMatch[2]) / 255,
            Number(rgbaMatch[3]) / 255
          );
          if (rgbaMatch[4] !== undefined) mat.opacity = Number(rgbaMatch[4]);
        } else {
          mat.color.set(cfg.color);
        }

        const mergedMesh = new MeshClass(geom, mat);
        mergedMesh.rotation.copy(earthMesh.rotation);
        mergedMesh.visible = cfg.visible;
        mergedMesh.renderOrder = 2;
        cfg._mesh = mergedMesh;

        earthMesh.parent.add(mergedMesh);
      })
      .catch(err => console.error(err));
  });

  rasterLayers.forEach(cfg => {
    const img = new Image();
    img.onload = () => {
      const texture = new TextureClass(img);
      texture.colorSpace = sphereMaterial.map.colorSpace;
      texture.needsUpdate = true;

      const mat = new MaterialClass({
        map: texture,
        color: '#ffffff',
        transparent: true,
        opacity: cfg.opacity ?? 1,
        depthWrite: false,
        side: 2
      });

      let overlayMesh;
      const radius = 100 * (1 + (cfg.altitude || 0.001));

      if (cfg.bounds) {
        // [west, south, east, north] in degrees
        const [west, south, east, north] = cfg.bounds;
        const deg2rad = Math.PI / 180;

        const phiStart = (west + 180) * deg2rad;
        const phiLength = (east - west) * deg2rad;
        const thetaStart = (90 - north) * deg2rad;
        const thetaLength = (north - south) * deg2rad;

        const patchGeom = new SphereGeomClass(
          radius,
          48,
          48,
          phiStart,
          phiLength,
          thetaStart,
          thetaLength
        );

        overlayMesh = new MeshClass(patchGeom, mat);
        // Match Globe.gl's internal sphere orientation
        overlayMesh.rotation.copy(earthMesh.rotation);
      } else {
        overlayMesh = earthMesh.clone();
        overlayMesh.material = mat;
        const s = 1 + (cfg.altitude || 0.001);
        overlayMesh.scale.set(
          earthMesh.scale.x * s,
          earthMesh.scale.y * s,
          earthMesh.scale.z * s
        );
      }

      overlayMesh.visible = cfg.visible;
      overlayMesh.renderOrder = 1;
      cfg._mesh = overlayMesh;

      earthMesh.parent.add(overlayMesh);
    };
    img.src = cfg.file;
  });
});

// 4d. Fetch and render point GeoJSON layers as radial 3D spikes
Promise.all(
  pointLayers.map(cfg =>
    fetch(cfg.file)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status} loading ${cfg.file}`);
        return res.json();
      })
      .then(geojson => {
        if (!geojson || !geojson.features) return [];
        return geojson.features
          .filter(f => f.geometry && f.geometry.type === 'Point')
          .map(f => ({
            cfg,
            lng: f.geometry.coordinates[0],
            lat: f.geometry.coordinates[1],
            props: f.properties || {}
          }));
      })
      .catch(err => {
        console.error(err);
        return [];
      })
  )
).then(results => {
  allPoints = results.flat();

  world
    .pointsData(allPoints.filter(d => d.cfg.visible))
    .pointLat(d => d.lat)
    .pointLng(d => d.lng)
    .pointAltitude(d => d.cfg.visible ? getPointAltitude(d) : 0)
    .pointRadius(d => d.cfg.radius ?? 0.15)
    .pointColor(d => d.cfg.visible ? d.cfg.color : 'rgba(0,0,0,0)')
    .pointLabel(d => `Pigs: ${d.props[d.cfg.heightProp] ?? 0}`)
    .pointsTransitionDuration(0);
});

// 4e. Fetch spoke points and connect each to its hub via Globe.gl arcsData
Promise.all(
  arcLayers.map(cfg =>
    fetch(cfg.file)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status} loading ${cfg.file}`);
        return res.json();
      })
      .then(geojson => {
        if (!geojson || !geojson.features) return [];
        const [hubLng, hubLat, hubName = 'Hub'] = cfg.hub;

        return geojson.features
          .filter(f => f.geometry && f.geometry.type === 'Point')
          .map(f => ({
            cfg,
            hubName,
            startLng: hubLng,
            startLat: hubLat,
            endLng: f.geometry.coordinates[0],
            endLat: f.geometry.coordinates[1],
            props: f.properties || {}
          }));
      })
      .catch(err => {
        console.error(err);
        return [];
      })
  )
).then(results => {
  allArcs = results.flat();

  world
    .arcsData(allArcs.filter(d => d.cfg.visible))
    .arcStartLat(d => d.startLat)
    .arcStartLng(d => d.startLng)
    .arcEndLat(d => d.endLat)
    .arcEndLng(d => d.endLng)
    .arcColor(d => d.cfg.visible ? d.cfg.color : 'rgba(0,0,0,0)')
    .arcStroke(d => d.cfg.stroke ?? 0.5)
    .arcAltitude(d => d.cfg.altitude ?? null)
    .arcLabel(d => {
      const target = d.props[d.cfg.labelProp] ?? 'Destination';
      const metric = d.cfg.valueProp && d.props[d.cfg.valueProp] != null
        ? `<br/>${d.cfg.valueProp}: <b>${d.props[d.cfg.valueProp]}</b>`
        : '';
      return `<div style="padding:4px 8px;background:rgba(10,10,12,0.85);border:1px solid rgba(255,255,255,0.2);border-radius:4px;font-size:12px;">
        <b>${d.hubName} → ${target}</b>${metric}
      </div>`;
    })
    .arcsTransitionDuration(0);
});

//4f. Fetch and render all vector GeoJSON polygons
Promise.all( // waits for all parts to run before implementing them together (kinda)
  polygonLayers.map(cfg => //loops through every polygon layer configuration in polygonLayers; .map() transforms each cfg object into asynchronous Promise—a placeholder representing a network task to finish later
    fetch(cfg.file) //downloads the linked file (geojson)
      .then(res => res.json()) // once network responds: res is "raw" network response; .json() parses text into standard JS object
      .then(geojson => extractPolygons(geojson, cfg)) // once the previous step finishes, this one takes the geojson and passes it into extractPolygons, returning an array of feature objects for specific layer [feature 1, feature 2]
  ) // once the .map() function is complete (the file has been downloaded), everything runs at the same time; helps with managing unpredictable download times
).then(results => { // results is an array of arrays: one sub-array per layer file [[nlFeature1, nlFeature2], [otherLayerFeature1]]
   allPolygons = results.flat(); //Globe.gl expects flattened arrays (no sub-arrays) so .flat() removes one level of bracket nesting and stores combined list in allPolygons, which will later be tapped into in world.polygonsData(allPolygons.filter(d => d.cfg.visible))

  world
    .polygonCapColor(d => `rgba(${d.cfg.rgb}, ${d.cfg.opacity})`) // d is an arrow function that calls once per polygon feature and passes that feature object into d; 
    .polygonSideColor(() => "rgba(255, 255, 255, 0)")
    .polygonAltitude(d => d.cfg.altitude)
    .polygonsTransitionDuration(0)
    .polygonsData(allPolygons.filter(d => d.cfg.visible))
});

// 5. Connect transparency slider
document.getElementById('opacitySlider').addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  sphereMaterial.opacity = val;
  sphereMaterial.transparent = val < 0.99;
  sphereMaterial.depthWrite = val >= 0.99;
});



/* old version

// 6. Generate layer toggle checkboxes automatically from layers.js
const togglesContainer = document.getElementById('layerToggles');

Object.values(LAYERS).forEach(cfg => {
  const label = document.createElement('label');
  label.className = 'layer-toggle';

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = cfg.visible;

  const swatch = document.createElement('span');
  swatch.className = 'layer-swatch';
  swatch.style.backgroundColor = cfg.color;

  const text = document.createElement('span');
  text.textContent = cfg.name;

  checkbox.addEventListener('change', (e) => {
    cfg.visible = e.target.checked;

    if (cfg._mesh) {
      cfg._mesh.visible = cfg.visible;
    } else if (cfg.type === 'point') {
      world.pointsData(allPoints.filter(d => d.cfg.visible));
    } else if (cfg.type === 'arc') {
      world.arcsData(allArcs.filter(d => d.cfg.visible));
    } else {
      world.pathsData(allLines.filter(d => d.cfg.visible));
    }
  });

  label.append(checkbox, swatch, text);
  togglesContainer.appendChild(label);
});

*/

