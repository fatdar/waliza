import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#molecule-canvas');
const fallback = $('#webgl-fallback');
const controls = {
  ph: $('#ph-slider'),
  temperature: $('#temp-slider'),
  substrate: $('#substrate-slider'),
  inhibitor: $('#inhibitor-slider'),
};
const output = {
  ph: $('#ph-value'),
  temperature: $('#temp-value'),
  substrate: $('#substrate-value'),
  inhibitor: $('#inhibitor-value'),
  rate: $('#rate-value'),
  state: $('#enzyme-state'),
  stateSite: $('#site-status'),
  explanation: $('#explanation'),
  rateDescription: $('#rate-description'),
  km: $('#km-label'),
  curve: $('#curve-path'),
  curvePoint: $('#curve-point'),
  meter: $('#meter-progress'),
};

const clamp = (number, low, high) => Math.min(high, Math.max(low, number));
const gaussian = (value, optimum, width) => Math.exp(-0.5 * ((value - optimum) / width) ** 2);
const values = () => ({
  ph: Number(controls.ph.value),
  temperature: Number(controls.temperature.value),
  substrate: Number(controls.substrate.value),
  inhibitor: Number(controls.inhibitor.value),
});

const missions = [
  { title: 'Repara el sitio activo', subtitle: 'RETO 01 · RECUPERACIÓN', description: 'La enzima perdió su forma ideal. Ajusta el entorno para que el sustrato vuelva a encajar.', start: { ph: 3.5, temperature: 25, substrate: 30, inhibitor: 30 }, hint: 'Busca un pH cercano a 7 y mantén la enzima en su zona de confort.', checks: (state, kinetic) => [state.ph >= 6.5 && state.ph <= 7.5, state.temperature >= 32 && state.temperature <= 42, state.substrate >= 35, state.inhibitor <= 10, kinetic.rate >= 25] },
  { title: 'Vence al inhibidor', subtitle: 'RETO 02 · COMPETENCIA', description: 'Un inhibidor ocupa el sitio activo. Reduce su efecto y aporta sustrato para rescatar la velocidad.', start: { ph: 7, temperature: 37, substrate: 25, inhibitor: 75 }, hint: 'El inhibidor compite por el mismo lugar que el sustrato: baja su concentración.', checks: (state, kinetic) => [state.ph >= 6.5 && state.ph <= 7.5, state.temperature >= 32 && state.temperature <= 42, state.substrate >= 55, state.inhibitor <= 25, kinetic.rate >= 35] },
  { title: 'Evita el colapso térmico', subtitle: 'RETO 03 · DESNATURALIZACIÓN', description: 'La temperatura está dañando la enzima. Restablece una condición segura sin dejar caer la reacción.', start: { ph: 10.5, temperature: 70, substrate: 60, inhibitor: 15 }, hint: 'Enfriar ayuda a recuperar la forma; después ajusta las demás variables.', checks: (state, kinetic) => [state.ph >= 6.2 && state.ph <= 7.8, state.temperature >= 30 && state.temperature <= 42, state.substrate >= 70, state.inhibitor <= 20, kinetic.rate >= 50] },
];
let missionIndex = 0;
let missionCleared = false;
let totalXP = 0;
let raycaster;
let pointerNdc;
let dragPlane;
let draggingSubstrate = false;
let manualDockUntil = 0;
const competition = { active: false, turn: 0, scores: [0, 0], until: 0, interval: null };

function renderCompetition() {
  $('#reaction-count-0').textContent = String(competition.scores[0]);
  $('#reaction-count-1').textContent = String(competition.scores[1]);
  $('#player-card-0').classList.toggle('active-player', competition.active && competition.turn === 0);
  $('#player-card-1').classList.toggle('active-player', competition.active && competition.turn === 1);
}

function playerName(player) {
  return $(`#player-name-${player}`).value.trim() || `Jugador ${player + 1}`;
}

function startCompetitionTurn(player) {
  competition.active = true;
  competition.turn = player;
  competition.until = Date.now() + 30000;
  $('#competition-next').hidden = true;
  $('#competition-start').hidden = true;
  $('#competition-status').textContent = `TURNO DE ${playerName(player)}`.toUpperCase();
  $('#competition-message').textContent = '¡A jugar! Encaja el sustrato tantas veces como puedas.';
  renderCompetition();
  clearInterval(competition.interval);
  competition.interval = window.setInterval(() => {
    const remaining = Math.max(0, Math.ceil((competition.until - Date.now()) / 1000));
    $('#competition-clock').textContent = `00:${String(remaining).padStart(2, '0')}`;
    if (remaining > 0) return;
    competition.active = false;
    clearInterval(competition.interval);
    $('#competition-clock').textContent = '00:00';
    if (player === 0) {
      $('#competition-status').textContent = 'CAMBIO DE TURNO';
      $('#competition-message').textContent = `¡${playerName(0)} logró ${competition.scores[0]} reacciones! Pasa el dispositivo.`;
      $('#competition-next').hidden = false;
    } else {
      const [a, b] = competition.scores;
      const n0 = playerName(0);
      const n1 = playerName(1);
      const result = a === b ? `¡Empate! ${a} reacciones cada quien.` : `¡${a > b ? n0 : n1} gana con ${Math.max(a, b)} reacciones!`;
      $('#competition-status').textContent = a === b ? 'PARTIDA EMPATADA' : '¡TENEMOS GANADOR!';
      $('#competition-message').textContent = `${result} Marcador final: ${a}–${b}.`;
      $('#competition-start').hidden = false;
      $('#competition-start').textContent = 'Jugar revancha';
      $('#competition-clock').textContent = 'FIN';
    }
    renderCompetition();
  }, 200);
}

let renderer;
let scene;
let camera;
let orbit;
let enzyme;
let enzymeGeometry;
let enzymeBasePositions;
let substrate;
let inhibitor;
let products;
let activeRing;
let productA;
let productB;
let animationFrame = 0;
let previousTime = 0;
let elapsed = 0;
let isPaused = false;
let activityColor = new THREE.Color('#35d0ba');

try {
  initScene();
  window.addEventListener('resize', resizeRenderer);
  requestAnimationFrame(animate);
} catch (error) {
  console.error('No se pudo iniciar la vista molecular 3D:', error);
  fallback.hidden = false;
  canvas.style.display = 'none';
}

function createEnzymeGeometry() {
  const silhouette = new THREE.Shape();
  silhouette.moveTo(-2.0, -1.05);
  silhouette.bezierCurveTo(-2.38, -0.4, -2.24, 0.62, -1.72, 1.18);
  silhouette.bezierCurveTo(-1.28, 1.63, -0.78, 1.57, -0.42, 1.36);
  silhouette.lineTo(-0.60, 0.91);
  silhouette.lineTo(-0.36, 0.61);
  silhouette.quadraticCurveTo(0, 0.48, 0.36, 0.61);
  silhouette.lineTo(0.60, 0.91);
  silhouette.lineTo(0.42, 1.36);
  silhouette.bezierCurveTo(0.78, 1.57, 1.28, 1.63, 1.72, 1.18);
  silhouette.bezierCurveTo(2.24, 0.62, 2.38, -0.4, 2.0, -1.05);
  silhouette.bezierCurveTo(1.50, -1.55, 0.55, -1.68, 0, -1.62);
  silhouette.bezierCurveTo(-0.55, -1.68, -1.50, -1.55, -2.0, -1.05);

  const geometry = new THREE.ExtrudeGeometry(silhouette, {
    depth: 0.62,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.11,
    bevelThickness: 0.12,
    curveSegments: 12,
  });
  geometry.translate(0, 0, -0.31);
  geometry.computeVertexNormals();
  return geometry;
}

function createSubstrateGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.49, 0.57);
  shape.lineTo(-0.32, -0.04);
  shape.quadraticCurveTo(-0.25, -0.37, 0, -0.42);
  shape.quadraticCurveTo(0.25, -0.37, 0.32, -0.04);
  shape.lineTo(0.49, 0.57);
  shape.quadraticCurveTo(0, 0.75, -0.49, 0.57);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.48,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.07,
    bevelThickness: 0.08,
    curveSegments: 12,
  });
  geometry.translate(0, 0, -0.24);
  return geometry;
}

function initScene() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#0a1b29');
  scene.fog = new THREE.Fog('#0a1b29', 10, 23);
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 70);
  camera.position.set(5.5, 3.9, 9.2);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.075;
  orbit.minDistance = 5.7;
  orbit.maxDistance = 14;
  orbit.maxPolarAngle = Math.PI * 0.84;
  orbit.target.set(0, 0.22, 0);
  orbit.autoRotate = true;
  orbit.autoRotateSpeed = 0.65;

  scene.add(new THREE.HemisphereLight('#b9f5ef', '#122434', 2.05));
  const keyLight = new THREE.DirectionalLight('#e4fff8', 3.1);
  keyLight.position.set(-3.5, 6.5, 5.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);
  const rimLight = new THREE.PointLight('#35d0ba', 27, 10, 2);
  rimLight.position.set(3.4, 2.6, -2.7);
  scene.add(rimLight);
  const purpleLight = new THREE.PointLight('#9181ff', 14, 9, 2);
  purpleLight.position.set(-3.1, 0.6, 3.8);
  scene.add(purpleLight);
  const warmLight = new THREE.PointLight('#ffb368', 9, 7, 2);
  warmLight.position.set(0, 3.5, 2.2);
  scene.add(warmLight);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshStandardMaterial({ color: '#0a1b29', roughness: 0.74, metalness: 0.12 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -2.12;
  ground.receiveShadow = true;
  scene.add(ground);
  const grid = new THREE.GridHelper(18, 42, '#27515c', '#173440');
  grid.position.y = -2.095;
  grid.material.transparent = true;
  grid.material.opacity = 0.26;
  scene.add(grid);

  const enzymeMaterial = new THREE.MeshPhysicalMaterial({
    color: '#278d87',
    emissive: '#0b373b',
    emissiveIntensity: 0.72,
    roughness: 0.3,
    metalness: 0.16,
    clearcoat: 0.72,
    clearcoatRoughness: 0.24,
  });
  enzymeGeometry = createEnzymeGeometry();
  enzymeBasePositions = enzymeGeometry.attributes.position.array.slice();
  enzyme = new THREE.Mesh(enzymeGeometry, enzymeMaterial);
  enzyme.castShadow = true;
  enzyme.receiveShadow = true;
  scene.add(enzyme);

  const siteGlow = new THREE.Mesh(
    new THREE.TorusGeometry(0.27, 0.027, 10, 64),
    new THREE.MeshBasicMaterial({ color: '#7ef2d9', transparent: true, opacity: 0.72 }),
  );
  siteGlow.position.set(0, 0.61, 0.37);
  activeRing = siteGlow;
  scene.add(siteGlow);

  substrate = new THREE.Mesh(
    createSubstrateGeometry(),
    new THREE.MeshPhysicalMaterial({ color: '#a69cff', emissive: '#312861', emissiveIntensity: 0.56, roughness: 0.27, metalness: 0.12, clearcoat: 0.9 }),
  );
  substrate.castShadow = true;
  substrate.position.set(0, 3.1, 0.35);
  scene.add(substrate);

  inhibitor = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.20, 2),
    new THREE.MeshPhysicalMaterial({ color: '#f3b268', emissive: '#77411c', emissiveIntensity: 0.65, roughness: 0.29, metalness: 0.1, clearcoat: 0.85 }),
  );
  inhibitor.position.set(0, 0.86, 0.74);
  inhibitor.visible = false;
  inhibitor.castShadow = true;
  scene.add(inhibitor);

  products = new THREE.Group();
  const productMaterialA = new THREE.MeshPhysicalMaterial({ color: '#93ead9', emissive: '#1d685c', emissiveIntensity: 0.55, roughness: 0.28, clearcoat: 0.7 });
  const productMaterialB = new THREE.MeshPhysicalMaterial({ color: '#c6f4d0', emissive: '#427550', emissiveIntensity: 0.4, roughness: 0.32, clearcoat: 0.7 });
  productA = new THREE.Mesh(new THREE.SphereGeometry(0.19, 22, 18), productMaterialA);
  productB = new THREE.Mesh(new THREE.SphereGeometry(0.17, 22, 18), productMaterialB);
  productA.castShadow = productB.castShadow = true;
  products.add(productA, productB);
  products.visible = false;
  scene.add(products);

  for (let i = 0; i < 14; i += 1) {
    const size = 0.025 + (i % 3) * 0.012;
    const particle = new THREE.Mesh(
      new THREE.SphereGeometry(size, 8, 8),
      new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? '#35d0ba' : '#617f9a', transparent: true, opacity: 0.38 }),
    );
    const angle = i * 2.399;
    const radius = 2.75 + (i % 4) * 0.27;
    particle.position.set(Math.cos(angle) * radius, Math.sin(angle * 1.6) * 1.1, Math.sin(angle) * 1.2);
    scene.add(particle);
  }
  raycaster = new THREE.Raycaster();
  pointerNdc = new THREE.Vector2();
  dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.35);
  setupCanvasDragging();
  resizeRenderer();
}

function setupCanvasDragging() {
  const dockMessage = $('#dock-message');
  const pointerOnCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointerNdc, camera);
  };
  canvas.addEventListener('pointerdown', (event) => {
    pointerOnCanvas(event);
    if (!raycaster.intersectObject(substrate).length) return;
    draggingSubstrate = true;
    orbit.enabled = false;
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = 'grabbing';
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!draggingSubstrate) return;
    pointerOnCanvas(event);
    const point = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(dragPlane, point)) substrate.position.set(point.x, point.y, 0.35);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!draggingSubstrate) return;
    draggingSubstrate = false;
    orbit.enabled = true;
    canvas.style.cursor = 'grab';
    const state = values();
    const kinetic = computeKinetics(state);
    const inPocket = Math.hypot(substrate.position.x, substrate.position.y - 1.1) < 0.82;
    const activeSiteOpen = state.inhibitor < 62 && kinetic.structuralIntegrity > 0.3;
    if (inPocket && activeSiteOpen) {
      substrate.position.set(0, 1.1, 0.35);
      manualDockUntil = performance.now() + 1800;
      dockMessage.textContent = '¡ENCAJE PERFECTO! +50 XP';
      dockMessage.classList.add('show', 'success');
      totalXP += 50;
      if (competition.active) {
        competition.scores[competition.turn] += 1;
        renderCompetition();
      }
      updateInterface();
    } else {
      dockMessage.textContent = inPocket ? 'SITIO BLOQUEADO · revisa inhibidor y forma' : 'PRUEBA OTRA VEZ · arrastra hasta la cavidad';
      dockMessage.classList.add('show');
      dockMessage.classList.remove('success');
    }
    window.setTimeout(() => dockMessage.classList.remove('show', 'success'), 1500);
  });
  canvas.addEventListener('pointercancel', () => {
    draggingSubstrate = false;
    orbit.enabled = true;
    canvas.style.cursor = 'grab';
  });
  canvas.style.cursor = 'grab';
}

function computeKinetics({ ph, temperature, substrate: substrateAmount, inhibitor: inhibitorAmount }) {
  const phActivity = gaussian(ph, 7, 2.15);
  const temperatureActivity = temperature <= 37
    ? Math.pow(2, (temperature - 37) / 10)
    : gaussian(temperature, 37, 20);
  const thermalDamage = clamp((temperature - 47) / 40, 0, 0.94);
  const acidDamage = clamp((3 - ph) / 3, 0, 0.85);
  const baseDamage = clamp((ph - 11) / 3, 0, 0.85);
  const phDamage = Math.max(acidDamage, baseDamage);
  const structuralIntegrity = clamp((1 - thermalDamage) * (1 - phDamage), 0.04, 1);
  const environmentActivity = clamp(phActivity * temperatureActivity * structuralIntegrity, 0, 1);
  const km = 35;
  const apparentKm = km * (1 + (inhibitorAmount / 100) * 3.5);
  const substrateSaturation = substrateAmount / (apparentKm + substrateAmount || 1);
  const rate = clamp(100 * substrateSaturation * environmentActivity, 0, 100);
  const inhibitorOccupancy = clamp((inhibitorAmount / 100) * 0.9, 0, 0.9);
  return { rate, phActivity, temperatureActivity, structuralIntegrity, environmentActivity, apparentKm, thermalDamage, phDamage, inhibitorOccupancy };
}

function renderKineticCurve(state) {
  const { ph, temperature, inhibitor } = state;
  const conditions = computeKinetics({ ph, temperature, inhibitor, substrate: 0 });
  const values = [];
  for (let index = 0; index <= 40; index += 1) {
    const s = index * 2.5;
    const fraction = (s / (conditions.apparentKm + s || 1)) * conditions.environmentActivity;
    const x = 8 + (index / 40) * 284;
    const y = 53 - fraction * 43;
    values.push(`${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  output.curve.setAttribute('d', values.join(' '));
  const current = Number(controls.substrate.value);
  const currentFraction = (current / (conditions.apparentKm + current || 1)) * conditions.environmentActivity;
  output.curvePoint.setAttribute('cx', (8 + (current / 100) * 284).toFixed(1));
  output.curvePoint.setAttribute('cy', (53 - currentFraction * 43).toFixed(1));
}

function explanationFor(state, kinetic) {
  const { ph, temperature, substrate: substrateAmount, inhibitor: inhibitorAmount } = state;
  if (temperature >= 65 || kinetic.structuralIntegrity < 0.22) {
    return 'El calor intenso o un pH extremo altera la estructura tridimensional: el sitio activo pierde su forma complementaria. La enzima puede desnaturalizarse y ya no encajar con normalidad.';
  }
  if (temperature > 48) {
    return 'Al subir demasiado la temperatura, la enzima se vuelve menos estable. El sitio activo empieza a deformarse; por eso disminuyen los encuentros eficaces entre enzima y sustrato.';
  }
  if (ph < 4 || ph > 10) {
    return `Con pH ${ph.toFixed(1)}, cambia el entorno químico de los grupos que mantienen la forma de la enzima. Al alejarse del óptimo, el sitio activo une peor al sustrato.`;
  }
  if (inhibitorAmount >= 25) {
    return 'El inhibidor competitivo ocupa parte de los sitios activos. El sustrato todavía puede reaccionar, pero compite por el mismo espacio; aumenta el Kₘ aparente y baja la velocidad.';
  }
  if (substrateAmount < 12) {
    return 'Hay pocas moléculas de sustrato disponibles, así que muchos sitios activos quedan vacíos. Al aumentar [S], suelen formarse más complejos enzima–sustrato por unidad de tiempo.';
  }
  if (substrateAmount > 78 && kinetic.rate > 58) {
    return 'Con mucho sustrato, la mayoría de los sitios activos está ocupada. La velocidad se aproxima a Vmáx y añadir más sustrato produce incrementos cada vez menores: ocurre la saturación.';
  }
  if (temperature < 15) {
    return 'El frío reduce el movimiento molecular y hace menos frecuentes los choques eficaces. Normalmente ralentiza la reacción sin desnaturalizar por sí solo la enzima.';
  }
  return 'En condiciones cercanas al óptimo, el sustrato encaja en el sitio activo. La enzima facilita la reacción y libera productos sin consumirse.';
}

function updateMorphology(kinetic) {
  if (!enzymeGeometry) return;
  const position = enzymeGeometry.attributes.position;
  const deformation = 1 - kinetic.structuralIntegrity;
  for (let i = 0; i < position.array.length; i += 3) {
    const x = enzymeBasePositions[i];
    const y = enzymeBasePositions[i + 1];
    const z = enzymeBasePositions[i + 2];
    const pocketWeight = Math.exp(-((x * x) / 0.9 + ((y - 0.85) ** 2) / 1.2));
    position.array[i] = x + deformation * (0.18 * Math.sin(y * 3.1 + x * 2.7) + 0.13 * x * pocketWeight);
    position.array[i + 1] = y + deformation * (0.20 * Math.sin(x * 3.4 - y * 1.7) - 0.16 * pocketWeight);
    position.array[i + 2] = z + deformation * 0.14 * Math.sin(x * 4 + y * 2.1);
  }
  position.needsUpdate = true;
  enzymeGeometry.computeVertexNormals();
  const integrity = kinetic.structuralIntegrity;
  enzyme.material.emissive.set(integrity < 0.35 ? '#571f34' : integrity < 0.72 ? '#554022' : '#0b373b');
  enzyme.material.color.set(integrity < 0.35 ? '#a25667' : integrity < 0.72 ? '#a18254' : '#278d87');
  activeRing.material.color.set(integrity < 0.35 ? '#ff8190' : integrity < 0.72 ? '#ffd18a' : '#7ef2d9');
  activeRing.material.opacity = clamp(0.35 + integrity * 0.48, 0.35, 0.83);
}

const objectiveLabels = [
  ['pH 6.5–7.5', 'T° 32–42 °C', '[S] ≥ 35 mM', 'Inhibidor ≤ 10%', 'Velocidad ≥ 25%'],
  ['pH 6.5–7.5', 'T° 32–42 °C', '[S] ≥ 55 mM', 'Inhibidor ≤ 25%', 'Velocidad ≥ 35%'],
  ['pH 6.2–7.8', 'T° 30–42 °C', '[S] ≥ 70 mM', 'Inhibidor ≤ 20%', 'Velocidad ≥ 50%'],
];

function renderMissionUI(state, kinetic) {
  const mission = missions[missionIndex];
  const checks = mission.checks(state, kinetic);
  $('#mission-title').textContent = mission.title;
  $('#mission-subtitle').textContent = mission.subtitle;
  $('#mission-description').textContent = mission.description;
  $('#mission-counter').textContent = `MISIÓN ${missionIndex + 1} / ${missions.length}`;
  $('#score-display').innerHTML = `✦ <b>${totalXP}</b> XP`;
  $('.mission-progress').querySelectorAll('.mission-step').forEach((step, index) => {
    step.classList.toggle('complete', index < missionIndex || (index === missionIndex && missionCleared));
    step.classList.toggle('current', index === missionIndex && !missionCleared);
  });
  $('#objective-list').innerHTML = objectiveLabels[missionIndex].map((label, index) => `<span class="objective-chip ${checks[index] ? 'met' : ''}"><i>${checks[index] ? '✓' : '·'}</i>${label}</span>`).join('');
  $('#check-mission').hidden = missionCleared;
  $('#next-mission').hidden = !missionCleared;
  $('#next-mission').textContent = missionIndex === missions.length - 1 ? 'Jugar campaña otra vez →' : 'Siguiente misión →';
  const feedback = $('#mission-feedback');
  feedback.classList.toggle('ready', checks.every(Boolean) && !missionCleared);
  feedback.classList.toggle('victory', missionCleared);
  if (missionCleared) {
    feedback.textContent = missionIndex === missions.length - 1
      ? '¡CAMPAÑA COMPLETADA! Enzima rescatada y 3 misiones superadas. ¡Buen trabajo, bióloga/o!'
      : `¡MISIÓN SUPERADA! +${Math.round(100 + kinetic.rate)} XP. Ya puedes desbloquear el siguiente reto.`;
  } else if (checks.every(Boolean)) {
    feedback.textContent = '¡Objetivos cumplidos! Pulsa «Comprobar misión» para reclamar tu experiencia.';
  } else {
    const missing = objectiveLabels[missionIndex].filter((_, index) => !checks[index]);
    feedback.textContent = `Falta: ${missing.join(' · ')}. ${mission.hint}`;
  }
}

function setMissionStart(index) {
  const start = missions[index].start;
  controls.ph.value = String(start.ph);
  controls.temperature.value = String(start.temperature);
  controls.substrate.value = String(start.substrate);
  controls.inhibitor.value = String(start.inhibitor);
}

function updateInterface() {
  const state = values();
  const kinetic = computeKinetics(state);
  output.ph.value = state.ph.toFixed(1);
  output.temperature.value = `${state.temperature} °C`;
  output.substrate.value = `${state.substrate} mM`;
  output.inhibitor.value = `${state.inhibitor} %`;
  for (const input of Object.values(controls)) {
    const min = Number(input.min);
    const max = Number(input.max);
    const percent = ((Number(input.value) - min) / (max - min)) * 100;
    input.style.setProperty('--fill', `${percent}%`);
  }
  output.rate.textContent = Math.round(kinetic.rate).toString();
  output.km.textContent = `Kₘ aparente ${Math.round(kinetic.apparentKm)} mM`;
  output.rateDescription.textContent = kinetic.rate >= 70 ? 'Velocidad elevada' : kinetic.rate >= 30 ? 'Actividad catalítica' : kinetic.rate > 2 ? 'Actividad reducida' : 'Reacción muy lenta';
  const stateLabel = kinetic.structuralIntegrity > 0.77 ? 'ÓPTIMA' : kinetic.structuralIntegrity > 0.4 ? 'ESTRESADA' : 'DESNATURALIZADA';
  output.state.innerHTML = `<i></i> ${stateLabel}`;
  output.state.classList.toggle('stressed', stateLabel === 'ESTRESADA');
  output.state.classList.toggle('denatured', stateLabel === 'DESNATURALIZADA');
  output.stateSite.textContent = stateLabel === 'ÓPTIMA' ? 'SITIO ACTIVO · DISPONIBLE' : stateLabel === 'ESTRESADA' ? 'SITIO ACTIVO · ALTERADO' : 'SITIO ACTIVO · DEFORMADO';
  const modelStatus = $('.model-status');
  modelStatus.classList.toggle('stressed', stateLabel === 'ESTRESADA');
  modelStatus.classList.toggle('denatured', stateLabel === 'DESNATURALIZADA');
  const circumference = 2 * Math.PI * 21;
  output.meter.style.strokeDashoffset = `${circumference * (1 - kinetic.rate / 100)}`;
  output.meter.style.stroke = stateLabel === 'DESNATURALIZADA' ? '#ff7c87' : stateLabel === 'ESTRESADA' ? '#f4b66e' : '#35d0ba';
  output.explanation.textContent = explanationFor(state, kinetic);
  $('#optimal-button').setAttribute('aria-label', 'Restablecer pH 7, temperatura 37 grados, sustrato 45 milimolar e inhibidor cero');
  renderKineticCurve(state);
  updateMorphology(kinetic);
  if (inhibitor) {
    inhibitor.visible = state.inhibitor > 0;
    inhibitor.scale.setScalar(0.78 + (state.inhibitor / 100) * 0.58);
    inhibitor.material.emissiveIntensity = 0.32 + (state.inhibitor / 100) * 0.82;
  }
  if (enzyme) {
    enzyme.material.emissiveIntensity = kinetic.structuralIntegrity < 0.35 ? 0.5 : 0.72;
  }
  renderMissionUI(state, kinetic);
}

function animate(now) {
  animationFrame = requestAnimationFrame(animate);
  const delta = Math.min((now - previousTime) / 1000 || 0, 0.04);
  previousTime = now;
  if (!isPaused) elapsed += delta;
  orbit?.update();
  if (substrate && inhibitor && products && enzyme) {
    const cycleLength = 9.2;
    const cycle = elapsed % cycleLength;
    const state = values();
    const kinetic = computeKinetics(state);
    const blockStrength = kinetic.inhibitorOccupancy;
    const bindingThreshold = 1 - blockStrength * 0.83;
    const canBindThisCycle = (elapsed * 0.1) % 1 < bindingThreshold;
    const approach = clamp(cycle / 2.5, 0, 1);
    const bind = clamp((cycle - 2.1) / 1.1, 0, 1);
    const release = clamp((cycle - 5.3) / 1.25, 0, 1);
    const retreat = clamp((cycle - 6.5) / 1.25, 0, 1);
    const targetY = canBindThisCycle ? 1.10 : 1.72;
    if (!draggingSubstrate) {
      substrate.visible = cycle < 6.8;
      substrate.position.y = 3.12 - approach * (3.12 - targetY) + Math.sin(elapsed * 2.1) * 0.035;
      substrate.position.x = canBindThisCycle ? 0 : 0.48 + Math.sin(elapsed * 3.2) * 0.1;
      substrate.rotation.y = Math.sin(elapsed * 0.65) * 0.12;
      substrate.rotation.z = canBindThisCycle ? Math.sin(elapsed * 1.3) * 0.025 : 0.18;
      if (cycle >= 3.3 && cycle < 6.8 && canBindThisCycle && state.inhibitor < 62 && kinetic.structuralIntegrity > 0.3) {
        substrate.position.y = targetY + Math.sin(elapsed * 2.6) * 0.018;
      }
    }
    products.visible = cycle >= 5.45 && cycle < 8.55 && canBindThisCycle && kinetic.rate > 1;
    if (manualDockUntil > now) {
      substrate.visible = true;
      substrate.position.set(0, 1.1, 0.35);
      products.visible = true;
    }
    const productTravel = products.visible ? retreat : 0;
    productA.position.set(-0.15 - productTravel * 1.1, 0.94 + productTravel * 0.52, 0.82 + productTravel * 0.14);
    productB.position.set(0.18 + productTravel * 0.92, 0.96 + productTravel * 0.76, 0.79 + productTravel * 0.2);
    productA.scale.setScalar(0.45 + 0.55 * release);
    productB.scale.setScalar(0.45 + 0.55 * release);
    const pulse = 1 + Math.sin(elapsed * 2.4) * 0.08;
    activeRing.scale.set(pulse, pulse, 1);
    activeRing.material.opacity = clamp(0.42 + Math.sin(elapsed * 2.3) * 0.16, 0.22, 0.82);
    inhibitor.position.y = 0.86 + Math.sin(elapsed * 1.6) * 0.035;
    inhibitor.rotation.x += delta * 0.65;
    inhibitor.rotation.y += delta * 0.9;
    enzyme.rotation.y = Math.sin(elapsed * 0.34) * 0.025;
  }
  renderer?.render(scene, camera);
}

function resizeRenderer() {
  if (!renderer || !camera) return;
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  renderer.setSize(bounds.width, bounds.height, false);
  camera.aspect = bounds.width / bounds.height;
  camera.updateProjectionMatrix();
}

for (const input of Object.values(controls)) input.addEventListener('input', updateInterface);
$('#reset-button').addEventListener('click', () => {
  setMissionStart(missionIndex);
  missionCleared = false;
  updateInterface();
});
$('#optimal-button').addEventListener('click', () => {
  controls.ph.value = '7';
  controls.temperature.value = '37';
  controls.substrate.value = '45';
  controls.inhibitor.value = '0';
  updateInterface();
});
$('#camera-button').addEventListener('click', () => {
  if (!camera || !orbit) return;
  camera.position.set(5.5, 3.9, 9.2);
  orbit.target.set(0, 0.22, 0);
  orbit.update();
});

$('#check-mission').addEventListener('click', () => {
  const state = values();
  const kinetic = computeKinetics(state);
  if (missions[missionIndex].checks(state, kinetic).every(Boolean) && !missionCleared) {
    missionCleared = true;
    totalXP += Math.round(100 + kinetic.rate);
  }
  updateInterface();
});

$('#next-mission').addEventListener('click', () => {
  if (missionIndex === missions.length - 1) {
    missionIndex = 0;
    totalXP = 0;
  } else {
    missionIndex += 1;
  }
  missionCleared = false;
  setMissionStart(missionIndex);
  updateInterface();
});

$('#competition-start').addEventListener('click', () => {
  competition.scores = [0, 0];
  $('#competition-clock').textContent = '00:30';
  startCompetitionTurn(0);
});
$('#competition-next').addEventListener('click', () => startCompetitionTurn(1));

updateInterface();
