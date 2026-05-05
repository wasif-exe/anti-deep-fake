let isScanning = false;
let lastFrameTime = 0;
let observer = null;
let currentVideoForOverlay = null;
let frameRequestID = null;

const captureCanvas = document.createElement("canvas");
const captureCtx = captureCanvas.getContext("2d");

function startScan() {
  if (isScanning) return;
  isScanning = true;
  scanAndAttach();

  observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.addedNodes.length) scanAndAttach();
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
  console.log("[SentinAI] Engine: ACTIVE (Native Resizing Mode)");
}

function stopScan() {
  isScanning = false;
  if (observer) observer.disconnect();
  if (frameRequestID) cancelAnimationFrame(frameRequestID);

  currentVideoForOverlay = null;

  const overlays = document.querySelectorAll(".video-analysis-overlay");
  overlays.forEach((o) => o.remove());

  document
    .querySelectorAll("video")
    .forEach((v) => delete v.dataset.sentinaiHandled);

  console.log("[SentinAI] Engine: TERMINATED");
}

function scanAndAttach() {
  const videos = Array.from(document.getElementsByTagName("video"));
  videos.forEach((video) => {
    if (!video.dataset.sentinaiHandled) {
      video.dataset.sentinaiHandled = "true";

      video.addEventListener("play", onVideoPlay);

      if (!video.paused) onVideoPlay({ target: video });
    }
  });
}

async function onVideoPlay(event) {
  const video = event.target;
  currentVideoForOverlay = video;

  async function processFrame(now) {
    if (
      !isScanning ||
      video.paused ||
      video.ended ||
      currentVideoForOverlay !== video
    ) {
      return;
    }

    if (now - lastFrameTime < 100) {
      frameRequestID = requestAnimationFrame(processFrame);
      return;
    }
    lastFrameTime = now;

    try {
      captureCanvas.width = 224;
      captureCanvas.height = 224;

      captureCtx.drawImage(video, 0, 0, 224, 224);

      const frameData = captureCanvas.toDataURL("image/jpeg", 0.7);

      chrome.runtime.sendMessage({
        action: "analyzeFrame",
        frameData: frameData,
      });
    } catch (e) {
    } finally {
      frameRequestID = requestAnimationFrame(processFrame);
    }
  }

  frameRequestID = requestAnimationFrame(processFrame);
}

/**
 * UI OVERLAY: Positioned absolutely over the video element
 */
function updateVideoOverlay(video, results) {
  if (!video || !isScanning || !results) return;

  let overlay = video.nextElementSibling;
  if (!overlay || !overlay.classList.contains("video-analysis-overlay")) {
    overlay = document.createElement("div");
    overlay.classList.add("video-analysis-overlay");
    overlay.style.position = "absolute";
    overlay.style.pointerEvents = "none";
    overlay.style.zIndex = "2147483647";
    video.parentNode.insertBefore(overlay, video.nextSibling);
  }

  overlay.style.top = `${video.offsetTop}px`;
  overlay.style.left = `${video.offsetLeft}px`;
  overlay.style.width = `${video.offsetWidth}px`;
  overlay.style.height = `${video.offsetHeight}px`;

  overlay.innerHTML = "";
  const canvas = document.createElement("canvas");
  canvas.width = video.offsetWidth;
  canvas.height = video.offsetHeight;
  overlay.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  drawForensicOverlay(ctx, results);
}

function drawForensicOverlay(ctx, results) {
  const { deepfake, attribution, latency } = results;

  if (deepfake && deepfake.isFake) {
    ctx.strokeStyle = "rgba(255, 0, 0, 0.9)";
    ctx.lineWidth = 15;
    ctx.strokeRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    ctx.fillStyle = "red";
    ctx.font = "bold 24px monospace";
    ctx.fillText("🚨 DEEPFAKE DETECTED", 20, 50);
  }

  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.fillRect(10, ctx.canvas.height - 60, 240, 50);
  ctx.fillStyle = "white";
  ctx.font = "12px monospace";
  ctx.fillText(
    `Source: ${attribution ? attribution.family : "Unknown"}`,
    20,
    ctx.canvas.height - 40,
  );
  ctx.fillText(`Process Time: ${latency}ms`, 20, ctx.canvas.height - 20);
}

chrome.runtime.onMessage.addListener((request) => {
  if (request.action === "startScan") {
    startScan();
  } else if (request.action === "stopScan") {
    stopScan();
  } else if (request.action === "analysisComplete" && request.results) {
    if (currentVideoForOverlay) {
      updateVideoOverlay(currentVideoForOverlay, request.results);
    }
  }
});
