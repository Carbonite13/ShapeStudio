export function downloadSVG(svgString, filename) {
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    triggerDownload(blob, `${filename}.svg`);
}

export function svgToRasterBlob(svgString, { format = "png", scale = 2, bgColor = "#111111" } = {}) {
    return new Promise((resolve, reject) => {
        const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(svgBlob);
        const img = new Image();

        img.onload = () => {
            const baseWidth = img.naturalWidth || 600;
            const baseHeight = img.naturalHeight || 600;

            const canvas = document.createElement("canvas");
            canvas.width = baseWidth * scale;
            canvas.height = baseHeight * scale;

            const ctx = canvas.getContext("2d");

            if (format === "jpeg") {
                ctx.fillStyle = bgColor;
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            }

            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(url);

            const mime = format === "jpeg" ? "image/jpeg" : "image/png";
            canvas.toBlob(
                (blob) => (blob ? resolve(blob) : reject(new Error("Canvas rasterization failed"))),
                mime,
                0.95
            );
        };

        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("Failed to decode SVG for raster export"));
        };

        img.src = url;
    });
}

export async function downloadRaster(svgString, filename, options = {}) {
    const blob = await svgToRasterBlob(svgString, options);
    const ext = options.format === "jpeg" ? "jpg" : "png";
    triggerDownload(blob, `${filename}.${ext}`);
}

export async function copyPNGToClipboard(svgString, { scale = 2 } = {}) {
    if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
        throw new Error("Clipboard image API unavailable in this browser context");
    }
    const blobPromise = svgToRasterBlob(svgString, { format: "png", scale });
    await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blobPromise }),
    ]);
}

function triggerDownload(blob, fullFilename) {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), {
        href: url,
        download: fullFilename,
    });
    a.click();
    URL.revokeObjectURL(url);
}
