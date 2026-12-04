const TERRAIN_CONFIG = {

    // Geometry & Grid Scale
    blockSize: 38,          // Footprint size of each isometric block (px)
    blockDepth: 100,        // Base pillar depth so blocks never float at the bottom (px)
    maxElevation: 75,       // Peak-to-valley vertical height range (px)
    stepQuantize: 30,       // Snaps height into stepped terraces (set to 0 for smooth hills)

    // Wave & Motion Dynamics
    speed: 0.012,           // Animation playback speed
    waveFrequencyX: 0.24,   // Horizontal wave tightness
    waveFrequencyY: 0.22,   // Vertical wave tightness
    secondaryScale: 0.65,   // Influence of diagonal cross-waves (0 to 1)
    ridgeScale: 0.45,       // Influence of perpendicular ridges (0 to 1)

    // Directional Lighting & Cast Shadows
    sunDirection: 'left',   // 'left' (light from top-left) or 'right' (light from top-right)
    shadowIntensity: 0.58,  // Darkness of shadows cast onto lower neighboring blocks (0 to 1)
    shadowReach: 1.4,       // How strongly tall neighbors darken adjacent blocks
    ambientOcclusion: 0.45, // Crevice darkening along vertical block seams (0 to 1)

    // Monochrome Luminance & Rim Highlights
    minLuminance: 32,       // Brightness of deepest valley tops (0 - 255)
    maxLuminance: 255,      // Brightness of highest peaks (0 - 255)
    litSideRatio: 0.54,     // Brightness multiplier for the sun-facing vertical side
    darkSideRatio: 0.22,    // Brightness multiplier for the shadowed vertical side
    edgeHighlight: 'rgba(255, 255, 255, 0.22)', // Crisp top-edge rim highlight

    // Performance & Rendering
    dprCap: 2               // Caps devicePixelRatio (1 = max FPS, 2 = sharp Retina)
};

class ShadowedIsometricTerrain {
    constructor(canvasId, userConfig = {}) {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) return;

        this.ctx = this.canvas.getContext('2d');
        this.config = { ...TERRAIN_CONFIG, ...userConfig };

        this.width = 0;
        this.height = 0;
        this.cols = 0;
        this.rows = 0;
        this.time = 0;
        this.elevationMap = [];

        this.handleResize = this.resize.bind(this);
        this.animate = this.animate.bind(this);

        this.init();
    }

    init() {
        window.addEventListener('resize', this.handleResize);
        this.resize();
        requestAnimationFrame(this.animate);
    }

    resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, this.config.dprCap);
        this.width = window.innerWidth;
        this.height = window.innerHeight;

        this.canvas.width = this.width * dpr;
        this.canvas.height = this.height * dpr;
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const { blockSize } = this.config;
        const tileW = blockSize * 1.732;
        const tileH = blockSize;

        // Overscan grid so edges stay covered during wave motion
        this.cols = Math.ceil(this.width / tileW) + 14;
        this.rows = Math.ceil(this.height / (tileH * 0.5)) + 18;
    }

    /**
     * Computes raw and quantized elevation at grid cell (c, r).
     */
    computeElevation(c, r) {
        const {
            waveFrequencyX,
            waveFrequencyY,
            secondaryScale,
            ridgeScale,
            maxElevation,
            stepQuantize
        } = this.config;

        const t = this.time;
        const wave1 = Math.sin(c * waveFrequencyX + t) * Math.cos(r * waveFrequencyY - t * 0.75);
        const wave2 = Math.sin((c + r) * (waveFrequencyX * 0.65) - t * 0.5) * secondaryScale;
        const ridge = Math.cos((c - r) * (waveFrequencyY * 0.6) + t * 0.4) * ridgeScale;

        const maxSum = 1 + secondaryScale + ridgeScale;
        const normalized = Math.max(0, Math.min(1, (wave1 + wave2 + ridge + maxSum) / (maxSum * 2)));

        let height = normalized * maxElevation;
        if (stepQuantize > 0) {
            height = Math.round(height / stepQuantize) * stepQuantize;
        }

        return {
            height,
            normalized: maxElevation > 0 ? height / maxElevation : 0
        };
    }

    /**
     * Precomputes the entire grid's elevation so blocks can inspect neighbors
     * for directional cast shadows and ambient occlusion.
     */
    buildElevationGrid() {
        this.elevationMap = new Array(this.rows);
        for (let r = 0; r < this.rows; r++) {
            this.elevationMap[r] = new Array(this.cols);
            for (let c = 0; c < this.cols; c++) {
                this.elevationMap[r][c] = this.computeElevation(c, r);
            }
        }
    }

    /**
     * Calculates how much shadow neighboring taller blocks cast onto block (c, r).
     * Returns a darkening factor between 0 (no shadow) and shadowIntensity.
     */
    calculateCastShadow(c, r, currentHeight) {
        const { sunDirection, maxElevation, shadowIntensity, shadowReach } = this.config;
        if (shadowIntensity <= 0 || maxElevation <= 0) return 0;

        // Determine which neighbor sits toward the sun source
        const sunNeighbor = sunDirection === 'left'
            ? this.elevationMap[r]?.[c - 1]
            : this.elevationMap[r - 1]?.[c];

        const diagonalNeighbor = this.elevationMap[r - 1]?.[c - 1];

        let heightDiff = 0;
        if (sunNeighbor && sunNeighbor.height > currentHeight) {
            heightDiff += (sunNeighbor.height - currentHeight);
        }
        if (diagonalNeighbor && diagonalNeighbor.height > currentHeight) {
            heightDiff += (diagonalNeighbor.height - currentHeight) * 0.45;
        }

        if (heightDiff <= 0) return 0;

        const shadowRatio = Math.min(1, (heightDiff / maxElevation) * shadowReach);
        return shadowRatio * shadowIntensity;
    }

    /**
     * Renders a single 3D shaded isometric column block with directional lighting,
     * cast shadows from taller neighbors, and vertical seam ambient occlusion.
     */
    drawIsoBlock(x, y, c, r) {
        const {
            blockSize,
            blockDepth,
            minLuminance,
            maxLuminance,
            litSideRatio,
            darkSideRatio,
            sunDirection,
            ambientOcclusion,
            edgeHighlight
        } = this.config;

        const cell = this.elevationMap[r][c];
        const elevation = cell.height;
        const norm = cell.normalized;

        const halfW = blockSize * 0.866; // cos(30°) * blockSize
        const halfH = blockSize * 0.5;   // sin(30°) * blockSize
        const totalH = blockDepth + elevation;
        const topY = y - elevation;

        // Apply cast shadow darkening from taller adjacent blocks
        const castShadow = this.calculateCastShadow(c, r, elevation);
        const lightMultiplier = 1 - castShadow;

        const baseTop = (minLuminance + norm * (maxLuminance - minLuminance)) * lightMultiplier;
        const topLum = Math.round(Math.max(0, Math.min(255, baseTop)));

        // Swap lit/shadowed side ratios depending on sunDirection
        const leftRatio = sunDirection === 'left' ? litSideRatio : darkSideRatio;
        const rightRatio = sunDirection === 'left' ? darkSideRatio : litSideRatio;

        const leftLum = Math.round(topLum * leftRatio);
        const rightLum = Math.round(topLum * rightRatio);

        // Top Diamond Face
        this.ctx.beginPath();
        this.ctx.moveTo(x, topY - halfH);
        this.ctx.lineTo(x + halfW, topY);
        this.ctx.lineTo(x, topY + halfH);
        this.ctx.lineTo(x - halfW, topY);
        this.ctx.closePath();
        this.ctx.fillStyle = `rgb(${topLum}, ${topLum}, ${topLum})`;
        this.ctx.fill();

        // Rim highlight (dimmed inside cast shadows)
        if (castShadow < 0.25) {
            this.ctx.strokeStyle = edgeHighlight;
            this.ctx.lineWidth = 0.75;
            this.ctx.stroke();
        }

        // Left Vertical Face
        this.ctx.beginPath();
        this.ctx.moveTo(x - halfW, topY);
        this.ctx.lineTo(x, topY + halfH);
        this.ctx.lineTo(x, topY + halfH + totalH);
        this.ctx.lineTo(x - halfW, topY + totalH);
        this.ctx.closePath();
        this.ctx.fillStyle = `rgb(${leftLum}, ${leftLum}, ${leftLum})`;
        this.ctx.fill();

        // Right Vertical Face
        this.ctx.beginPath();
        this.ctx.moveTo(x, topY + halfH);
        this.ctx.lineTo(x + halfW, topY);
        this.ctx.lineTo(x + halfW, topY + totalH);
        this.ctx.lineTo(x, topY + halfH + totalH);
        this.ctx.closePath();
        this.ctx.fillStyle = `rgb(${rightLum}, ${rightLum}, ${rightLum})`;
        this.ctx.fill();

        // Center Ridge Ambient Occlusion Line
        if (ambientOcclusion > 0) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, topY + halfH);
            this.ctx.lineTo(x, topY + halfH + totalH);
            this.ctx.strokeStyle = `rgba(0, 0, 0, ${ambientOcclusion})`;
            this.ctx.lineWidth = 1;
            this.ctx.stroke();
        }
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);
        this.buildElevationGrid();

        const { blockSize, blockDepth } = this.config;
        const halfW = blockSize * 0.866;
        const halfH = blockSize * 0.5;

        const startX = this.width / 2;
        const startY = -blockSize * 3;

        // Painter's Algorithm: Back-to-front rendering order
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const gridC = c - Math.floor(this.cols / 2);
                const gridR = r - 2;

                const screenX = startX + (gridC - gridR) * halfW;
                const screenY = startY + (gridC + gridR) * halfH;

                // Viewport culling
                if (
                    screenX < -blockSize * 2 ||
                    screenX > this.width + blockSize * 2 ||
                    screenY < -blockSize * 3 ||
                    screenY > this.height + blockDepth + blockSize * 2
                ) {
                    continue;
                }

                this.drawIsoBlock(screenX, screenY, c, r);
            }
        }
    }

    animate() {
        this.draw();
        this.time += this.config.speed;
        requestAnimationFrame(this.animate);
    }
}

// Initialize with default TERRAIN_CONFIG
document.addEventListener('DOMContentLoaded', () => {
    window.terrain = new ShadowedIsometricTerrain('graph-canvas');
});
