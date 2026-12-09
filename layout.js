//expand side bars

document.getElementById("sidebar_l_strip").addEventListener("click", sidebar_l_expand);

function sidebar_l_expand() {
  document.getElementById("sidebar_l").classList.toggle("container_sidebar_l_expanded");
  document.getElementById("sidebar_l_content").classList.toggle("container_sidebar_l_content_expanded");
  document.getElementById("sidebar_l_strip").classList.toggle("container_sidebar_strip_expanded");
}

document.getElementById("sidebar_r_strip").addEventListener("click", sidebar_r_expand);

function sidebar_r_expand() {
  document.getElementById("sidebar_r").classList.toggle("container_sidebar_r_expanded");
  document.getElementById("sidebar_r_content").classList.toggle("container_sidebar_r_content_expanded");
  document.getElementById("sidebar_r_strip").classList.toggle("container_sidebar_strip_expanded");
}

// Generate layer toggle checkboxes automatically from layers.js and place them within sidebar_strip_l

const togglesContainer = document.getElementById('layerToggles');

Object.values(LAYERS).forEach(cfg => {

  const button = document.createElement('button');
  button.type = "button";
  button.className = "layer_toggle_btn";
  button.dataset.tooltip = cfg.name;
  button.setAttribute('aria-label', cfg.name);
  button.style.backgroundColor = cfg.color;
  if(cfg.visible === true) {
    button.classList.add('is-active')
  }

  button.addEventListener("click", layerToggleFunction);

  function layerToggleFunction (e) {
    e.stopPropagation();
    setLayerVisibility (cfg, !cfg.visible);
    document.querySelectorAll('.narrative_toggle').forEach(syncNarrativeState);
  }

  /* old code
  cfg.visible = !cfg.visible;
    button.classList.toggle('is-active', cfg.visible) 
    */

  togglesContainer.appendChild(button);
  cfg._dotBtn = button;

});

//opacity slider propagation stop

document.getElementById("opacitySlider").addEventListener("click", OpacitySliderNonPropagation);

function OpacitySliderNonPropagation(e) {
  e.stopPropagation();
}

//layer toggling

function setLayerVisibility(cfg, isVisible) {
  if (cfg.visible === isVisible) {return}; 
  cfg.visible = isVisible;
  cfg._dotBtn.classList.toggle("is-active", isVisible)

  if (cfg._mesh) {
      cfg._mesh.visible = cfg.visible;
    } else if (cfg.type === 'point') {
      world.pointsData(allPoints.filter(d => d.cfg.visible));
    } else if (cfg.type === 'arc') {
      world.arcsData(allArcs.filter(d => d.cfg.visible));
    } else if (cfg.type === 'polygon'){
      if (isVisible) {cfg.opacity = cfg.defaultOpacity};
      world.polygonsData(allPolygons.filter(d => d.cfg.visible));
      world.polygonCapColor(world.polygonCapColor()); // world.polygonCapColor() is a getter and hands back exact arrow function registered in map.js 4f; outer call (with world.polygonCapColor inside parentheses) treats it as a fresh stlye update; this is needed so that Globe.gl continuously checks the opacity of LAYERS.NL as it is now animated and not static
    } else {
      world.pathsData(allLines.filter(d => d.cfg.visible));
    }
}

//link layer toggling to data-layer="x,y" inside the HTML buttons and save it as getGroupConfigs
function getGroupConfigs(btn) { 
  return btn.dataset.layers.split(",")
  .map(key => key.trim())
  .map(key => LAYERS[key])
  .filter(Boolean)
}

//sync visibility of layers
function syncNarrativeState(btn) {
  const configs = getGroupConfigs(btn);
  const anyVisible = configs.some(cfg => cfg.visible);
  btn.classList.toggle("is-active", anyVisible)
}

document.querySelectorAll(".narrative_toggle").forEach(btn => {
  syncNarrativeState (btn);
  btn.addEventListener("click", () => {
    const configs = getGroupConfigs(btn);
    const anyVisible = configs.some(cfg => cfg.visible);
    const targetState = !anyVisible;
    configs.forEach(cfg => setLayerVisibility(cfg, targetState));
    syncNarrativeState(btn);
  })
})

//expand narratives

document.getElementById("narrative_pig_button").addEventListener("click", narrativePigExpand);

function narrativePigExpand (){
  document.getElementById("narrative_pig").classList.toggle("narrative_expanded")
}

document.getElementById("narrative_citizen_button").addEventListener("click", narrativeCitizenExpand);

function narrativeCitizenExpand (){
  document.getElementById("narrative_citizen").classList.toggle("narrative_expanded")
}

document.getElementById("narrative_peat_button").addEventListener("click", narrativePeatExpand);

function narrativePeatExpand (){
  document.getElementById("narrative_peat").classList.toggle("narrative_expanded")
}

document.getElementById("narrative_soil_button").addEventListener("click", narrativeSoilExpand);

function narrativeSoilExpand (){
  document.getElementById("narrative_soil").classList.toggle("narrative_expanded")
}