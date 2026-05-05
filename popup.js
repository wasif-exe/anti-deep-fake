let isScanning = false;

document.addEventListener("DOMContentLoaded", () => {
  const startScanButton = document.getElementById("startScan");
  const stopScanButton = document.getElementById("stopScan");
  const simulatedScanResultElement = document.getElementById(
    "simulatedScanResult",
  );

  startScanButton.addEventListener("click", startScan);
  stopScanButton.addEventListener("click", stopScan);

  function startScan() {
    isScanning = true;
    startScanButton.classList.add("hidden");
    stopScanButton.classList.remove("hidden");

    simulatedScanResultElement.textContent = "Scanning Tab Video...";
    simulatedScanResultElement.className =
      "text-center text-2xl font-bold text-yellow-500";

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: "startScan" });
      }
    });
  }

  function stopScan() {
    isScanning = false;
    startScanButton.classList.remove("hidden");
    stopScanButton.classList.add("hidden");

    simulatedScanResultElement.textContent = "Click 'Start Scan' to begin";
    simulatedScanResultElement.className = "text-center text-2xl font-bold";

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: "stopScan" });
      }
    });
  }

  chrome.runtime.onMessage.addListener((request) => {
    if (request.action === "updatePopupResults" && isScanning) {
      const results = request.results;

      if (results.deepfake.isFake) {
        simulatedScanResultElement.textContent = "DEEPFAKE DETECTED";
        simulatedScanResultElement.className =
          "text-center text-2xl font-bold text-red-500 animate-pulse";
      } else {
        simulatedScanResultElement.textContent = "SECURE / REAL";
        simulatedScanResultElement.className =
          "text-center text-2xl font-bold text-green-500";
      }

      document.getElementById("deepfakeResult").textContent = results.deepfake
        .isFake
        ? "🚨 FAKE"
        : "CLEAN";
      document.getElementById("poseResult").textContent = "Active";
      document.getElementById("yoloResult").textContent =
        results.attribution.family;
      document.getElementById("objectResult").textContent =
        `${results.latency}ms`;
    }
  });
});
