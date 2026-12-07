/**
 * patterns/index.js
 * Lightweight pattern registry and single-active-module dynamic loader.
 * Only the currently selected pattern module is imported; switching patterns
 * drops the previous module reference from scope before loading the next.
 */

const PATTERN_CATALOG = {
  graphNetwork: {
    name: "Graph Network",
    load: () => import("./graph-network.js"),
  },
  truchet: {
    name: "Truchet Quarter Arcs",
    load: () => import("./truchet.js"),
  },
  brokenRings: {
    name: "Concentric Broken Rings",
    load: () => import("./broken-rings.js"),
  },
  topography: {
    name: "Topography Contours",
    load: () => import("./topography.js"),
  },
  isoTerrainBlocks: {
    name: "Isometric Terrain Blocks",
    load: () => import("./iso-terrain-blocks.js"),
  },
  isoTerrainShadows: {
    name: "Isometric Shadowed Blocks",
    load: () => import("./iso-terrain-shadows.js"),
  },
  curlingTendrils: {
    name: "Curling Tendrils",
    load: () => import("./curling-tendrils.js"),
  },
  harmonograph: {
    name: "Harmonograph Ribbon",
    load: () => import("./harmonograph.js"),
  },
  differentialGrowth: {
    name: "Differential Growth",
    load: () => import("./differential-growth.js"),
  },
  flowField: {
    name: "Flow Field",
    load: () => import("./flow-field.js"),
  },
  phyllotaxis: {
    name: "Phyllotaxis Spiral",
    load: () => import("./phyllotaxis.js"),
  },
  recursiveGrid: {
    name: "Recursive Grid",
    load: () => import("./recursive-grid.js"),
  },
  truchetWeave: {
    name: "Truchet Weave",
    load: () => import("./truchet-weave.js"),
  },
  turingContours: {
    name: "Turing Contours",
    load: () => import("./turing-contours.js"),
  },
  voronoiShatter: {
    name: "Voronoi Shatter",
    load: () => import("./voronoi-shatter.js"),
  },
  spiralVortex3D: {
    name: "3D Spiral Vortex",
    load: () => import("./spiral-vortex-3d.js"),
  },
  wavyMesh3d: {
    name: "3D Wavy Mesh",
    load: () => import("./wavy-mesh-3d.js"),
  },
  differentialGrowthPro: {
    name: "Differential Growth Pro",
    load: () => import("./differential-growth-pro.js"),
  },
};

let activeKey = null;
let activeModule = null;
let loadToken = 0;

/**
 * Returns dropdown option descriptors from the static manifest without importing pattern modules.
 * @returns {Array<{ label: string, value: string }>} Pattern select options
 */
export function getPatternOptions() {
  return Object.entries(PATTERN_CATALOG).map(([key, entry]) => ({
    label: entry.name,
    value: key,
  }));
}

/**
 * Checks whether a pattern key exists in the registry.
 * @param {string} key - Pattern identifier
 * @returns {boolean} True if registered
 */
export function hasPattern(key) {
  return Boolean(key && Object.hasOwn(PATTERN_CATALOG, key));
}

/**
 * Returns the fallback default pattern key.
 * @returns {string} First registered pattern key
 */
export function getDefaultPatternKey() {
  return Object.keys(PATTERN_CATALOG)[0];
}

/**
 * Returns the currently loaded pattern module, if any.
 * @returns {Object|null} Active pattern module or null
 */
export function getActivePattern() {
  return activeModule;
}

/**
 * Drops the active pattern module reference from scope so it can be garbage collected.
 */
export function unloadActivePattern() {
  loadToken += 1;
  activeKey = null;
  activeModule = null;
}

/**
 * Dynamically imports the requested pattern module, unloading any previous module from scope.
 * @param {string} key - Pattern identifier
 * @returns {Promise<Object|null>} Loaded pattern definition, or null if superseded by a newer load
 */
export async function loadPattern(key) {
  if (!hasPattern(key)) {
    throw new Error(`Unknown pattern key: ${key}`);
  }
  if (activeKey === key && activeModule) {
    return activeModule;
  }

  unloadActivePattern();
  const token = loadToken;
  const mod = await PATTERN_CATALOG[key].load();

  if (token !== loadToken) {
    return null;
  }

  activeKey = key;
  activeModule = mod.default;
  return activeModule;
}
