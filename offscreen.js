tf.setBackend("webgl").then(() => {
  console.log("[SentinAI Offscreen] WebGL Backend initialized");
});

chrome.runtime.onMessage.addListener(handleMessages);

async function handleMessages(message) {
  if (message.target !== "offscreen") {
    return;
  }

  if (message.action === "tensorFromFrameData") {
    const { frameData, tabId } = message;

    try {
      const img = new Image();

      img.onload = async () => {
        try {
          const tensor = tf.tidy(() => {
            const pixels = tf.browser.fromPixels(img); //
            const floated = tf.cast(pixels, "float32"); //
            const normalized = tf.div(floated, tf.scalar(255)); //
            return tf.expandDims(normalized, 0); //
          });

          const rawData = await tensor.data();
          const tensorShape = tensor.shape;

          const uint8View = new Uint8Array(rawData.buffer);
          let binaryString = "";
          const chunkSize = 10000;

          for (let i = 0; i < uint8View.length; i += chunkSize) {
            binaryString += String.fromCharCode.apply(
              null,
              uint8View.subarray(i, i + chunkSize),
            );
          }

          const dataString = btoa(binaryString);

          tensor.dispose();
          chrome.runtime.sendMessage({
            action: "runPrediction",
            tensorDataString: dataString,
            tensorShape: tensorShape,
            tabId: tabId,
          });
        } catch (innerError) {
          console.error(
            "[SentinAI Offscreen] Chunked Conversion Error:",
            innerError,
          );
        }
      };

      img.src = frameData;
    } catch (error) {
      console.error("[SentinAI Offscreen] Image Load Error:", error);
    }
  }
}
