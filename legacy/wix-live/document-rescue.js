
(() => {
  if (window.__gramSaathiDocumentRescue) return;
  window.__gramSaathiDocumentRescue = true;
  const STYLE_ID = "gs-document-rescue-style";
  let activeModal = null;
  let activeState = null;

  function addStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const link = document.createElement("link");
    link.id = STYLE_ID;
    link.rel = "stylesheet";
    link.href = "/document-rescue.css?v=20261121-1";
    document.head.appendChild(link);
  }

  function findScanGrid() {
    const candidates = Array.from(document.querySelectorAll("div")).filter((el) => {
      const text = el.innerText || "";
      const cls = typeof el.className === "string" ? el.className : "";
      return cls.includes("grid") &&
        (/Add a document|दस्तावेज़ जोड़ें/i.test(text)) &&
        (/Or try a sample paper|या नमूना काग़ज़/i.test(text)) &&
        el.getClientRects().length > 0;
    });
    candidates.sort((a, b) => (a.innerText || "").length - (b.innerText || "").length);
    return candidates[0] || null;
  }

  function installEntry() {
    if (document.getElementById("gs-rescue-entry")) return;
    const grid = findScanGrid();
    if (!grid || !grid.parentElement) return;
    addStyles();
    const entry = document.createElement("section");
    entry.id = "gs-rescue-entry";
    entry.className = "gs-rescue-entry";
    entry.innerHTML =
      "<div class='gs-rescue-entry-copy'>" +
        "<div class='gs-rescue-kicker'>SAHAYAK · DOCUMENT INTELLIGENCE</div>" +
        "<h3>Old, faded or torn land paper?</h3>" +
        "<p>Open Document Rescue to improve readability, inspect image quality and mark damaged areas before you try to read the record.</p>" +
      "</div>" +
      "<div class='gs-rescue-entry-action'>" +
        "<span class='gs-rescue-entry-pill'>Private browser preview</span>" +
        "<button type='button' class='gs-rescue-entry-button' id='gs-rescue-open'>✦ Open Document Rescue</button>" +
      "</div>";
    grid.parentElement.insertBefore(entry, grid);
    entry.querySelector("#gs-rescue-open").addEventListener("click", openRescue);
  }

  function modalMarkup() {
    return [
      "<div class='gs-rescue-dialog' role='dialog' aria-modal='true' aria-labelledby='gs-rescue-title'>",
      " <header class='gs-rescue-header'>",
      "  <div class='gs-rescue-brand'><div class='gs-rescue-brand-mark'>स</div><div><h2 id='gs-rescue-title'>Sahayak Document Rescue</h2><p>Make old land papers easier to read — without changing the original</p></div></div>",
      "  <button type='button' class='gs-rescue-close' id='gs-rescue-close' aria-label='Close Document Rescue'>×</button>",
      " </header>",
      " <div class='gs-rescue-content'>",
      "  <div class='gs-rescue-steps'><div class='gs-rescue-step active'><b>1</b> Upload</div><div class='gs-rescue-step active' id='gs-step-quality'><b>2</b> Quality report</div><div class='gs-rescue-step' id='gs-step-enhance'><b>3</b> Enhance</div><div class='gs-rescue-step' id='gs-step-review'><b>4</b> Review</div></div>",
      "  <div class='gs-rescue-layout'>",
      "   <div class='gs-rescue-card'>",
      "    <div class='gs-rescue-card-head'><strong>Document preview</strong><span class='gs-rescue-muted' id='gs-rescue-file-label'>No document selected</span></div>",
      "    <div class='gs-rescue-upload-empty' id='gs-rescue-empty'><div><div class='gs-rescue-upload-icon'>↥</div><h3>Bring your old document back into focus</h3><p>Choose a photo of a Jamabandi, Khasra, mutation order, sale deed or inheritance paper. For this browser preview, upload one page image at a time.</p><div class='gs-rescue-upload-actions'><button type='button' class='gs-rescue-btn primary' id='gs-rescue-choose'>＋ Choose document</button><button type='button' class='gs-rescue-btn' id='gs-rescue-camera'>▣ Take photo</button></div><input id='gs-rescue-file' type='file' accept='image/jpeg,image/png,image/webp,application/pdf' hidden><input id='gs-rescue-camera-file' type='file' accept='image/*' capture='environment' hidden><p style='margin-top:12px'>JPG · PNG · WEBP · PDF · up to 15 MB</p></div></div>",
      "    <div id='gs-rescue-preview' style='display:none'>",
      "     <div class='gs-rescue-preview-grid'>",
      "      <div class='gs-rescue-preview-card'><div class='gs-rescue-preview-label'><span>ORIGINAL</span><em>Untouched source</em></div><div class='gs-rescue-canvas-wrap'><canvas id='gs-rescue-original' class='gs-rescue-canvas'></canvas><canvas id='gs-rescue-damage' class='gs-rescue-damage-layer' aria-label='Manual damage marking layer'></canvas></div></div>",
      "      <div class='gs-rescue-preview-card'><div class='gs-rescue-preview-label'><span>ENHANCED PREVIEW</span><em>Browser adjustment</em></div><div class='gs-rescue-canvas-wrap'><canvas id='gs-rescue-enhanced' class='gs-rescue-canvas'></canvas></div></div>",
      "     </div>",
      "     <div class='gs-rescue-file-meta'><span id='gs-rescue-dimensions'>Image information</span><button type='button' class='gs-rescue-btn' id='gs-rescue-replace'>Replace file</button></div>",
      "    </div>",
      "    <div class='gs-rescue-pdf' id='gs-rescue-pdf'><strong>PDF selected</strong><br>The browser preview currently enhances individual page images. Full multi-page PDF rendering and server-side OCR will be connected in the processing stage.<br><a id='gs-rescue-pdf-open' href='#' target='_blank' rel='noopener'>Open original PDF in a new tab</a><div class='gs-rescue-upload-actions'><button type='button' class='gs-rescue-btn' id='gs-rescue-pdf-replace'>Choose a page photo instead</button></div></div>",
      "   </div>",
      "   <div class='gs-rescue-right'>",
      "    <div class='gs-rescue-card'><div class='gs-rescue-card-head'><strong>Image quality report</strong><span class='gs-rescue-muted'>Browser estimate</span></div><div class='gs-rescue-quality' id='gs-rescue-quality-empty'><div class='gs-rescue-quality-summary'>Waiting for a document</div><p class='gs-rescue-quality-note'>Upload a page image to estimate brightness, contrast and edge clarity.</p></div><div class='gs-rescue-quality' id='gs-rescue-quality' style='display:none'><div class='gs-rescue-quality-top'><div><div class='gs-rescue-quality-summary' id='gs-rescue-quality-summary'>Image needs review</div><p class='gs-rescue-quality-note' id='gs-rescue-quality-note'>These are visual indicators, not a document authenticity check.</p></div><div class='gs-rescue-score' id='gs-rescue-score'>—<small>/100</small></div></div><div class='gs-rescue-metrics'><div class='gs-rescue-metric'><b id='gs-rescue-brightness'>—</b><span>Brightness</span></div><div class='gs-rescue-metric'><b id='gs-rescue-contrast'>—</b><span>Contrast</span></div><div class='gs-rescue-metric'><b id='gs-rescue-edges'>—</b><span>Edge clarity</span></div></div><div class='gs-rescue-flags' id='gs-rescue-flags'></div></div></div>",
      "    <div class='gs-rescue-card'><div class='gs-rescue-card-head'><strong>Enhancement controls</strong><button type='button' class='gs-rescue-btn soft' id='gs-rescue-auto'>✦ Auto improve</button></div><div class='gs-rescue-controls'>",
      "     <div class='gs-rescue-control'><div class='gs-rescue-control-top'><label for='gs-rescue-bright'>Brightness</label><output id='gs-rescue-bright-value'>0</output></div><input class='gs-rescue-range' id='gs-rescue-bright' type='range' min='-45' max='45' value='0'><div class='gs-rescue-control-foot'><span>Darker</span><span>Brighter</span></div></div>",
      "     <div class='gs-rescue-control'><div class='gs-rescue-control-top'><label for='gs-rescue-contrast-control'>Contrast</label><output id='gs-rescue-contrast-value'>100%</output></div><input class='gs-rescue-range' id='gs-rescue-contrast-control' type='range' min='65' max='165' value='100'><div class='gs-rescue-control-foot'><span>Soft</span><span>Stronger</span></div></div>",
      "     <div class='gs-rescue-control'><div class='gs-rescue-control-top'><label for='gs-rescue-sharp'>Sharpen</label><output id='gs-rescue-sharp-value'>15%</output></div><input class='gs-rescue-range' id='gs-rescue-sharp' type='range' min='0' max='80' value='15'><div class='gs-rescue-control-foot'><span>Natural</span><span>More detail</span></div></div>",
      "     <div class='gs-rescue-checks'><label class='gs-rescue-check'><input type='checkbox' id='gs-rescue-gray'> Grayscale preview</label><label class='gs-rescue-check'><input type='checkbox' id='gs-rescue-invert'> Invert preview</label></div>",
      "     <div style='display:flex;justify-content:flex-end;margin-top:12px'><button type='button' class='gs-rescue-btn' id='gs-rescue-reset'>↺ Reset adjustments</button></div>",
      "    </div></div>",
      "    <div class='gs-rescue-damage'><div><strong>✎ Mark torn or missing areas</strong><p>Draw over a torn section on the original. Marking does not reconstruct missing text.</p></div><div style='display:flex;gap:6px'><button type='button' class='gs-rescue-btn' id='gs-rescue-mark'>Mark area</button><button type='button' class='gs-rescue-btn' id='gs-rescue-clear-marks'>Clear</button></div></div>",
      "   </div>",
      "  </div>",
      "  <div class='gs-rescue-footer'><div class='gs-rescue-footer-note'><strong>Important:</strong> The original stays unchanged. This preview runs locally in your browser; no OCR result is being generated or saved to your case yet. Torn or unreadable text must remain unfilled until verified against another source.</div><div class='gs-rescue-footer-actions'><button type='button' class='gs-rescue-btn' id='gs-rescue-export-report' disabled>Download review note</button><button type='button' class='gs-rescue-btn primary' id='gs-rescue-download' disabled>↓ Download enhanced JPG</button></div></div>",
      " </div>",
      " <div class='gs-rescue-bottombar'><span>SAHAYAK DOCUMENT RESCUE · PREVIEW MODE</span><span id='gs-rescue-bottom-status'>Waiting for upload</span></div>",
      "</div>"
    ].join("");
  }

  function openRescue() {
    addStyles();
    if (!activeModal || !document.body.contains(activeModal)) {
      activeModal = document.createElement("div");
      activeModal.id = "gs-rescue-overlay";
      activeModal.className = "gs-rescue-overlay";
      activeModal.innerHTML = modalMarkup();
      document.body.appendChild(activeModal);
      wireModal(activeModal);
    }
    activeModal.classList.add("gs-open");
    document.body.style.overflow = "hidden";
    const close = activeModal.querySelector("#gs-rescue-close");
    if (close) close.focus();
  }

  function closeRescue() {
    if (!activeModal) return;
    stopCamera();
    activeModal.classList.remove("gs-open");
    document.body.style.overflow = "";
    if (activeState && activeState.url) URL.revokeObjectURL(activeState.url);
    activeState = null;
  }

  function wireModal(root) {
    const byId = (id) => root.querySelector("#" + id);
    activeState = {
      file: null, url: null, width: 0, height: 0, pixels: null, quality: null,
      marks: [], marking: false, pointerDown: false, currentStroke: null,
      controls: { brightness: 0, contrast: 100, sharpness: 15, gray: false, invert: false }
    };
    const cameraPanel = document.createElement("div");
    cameraPanel.id = "gs-rescue-camera-panel";
    cameraPanel.style.cssText = "display:none;width:100%;max-width:680px;margin:0 auto;padding:14px;box-sizing:border-box;background:#fff;border:1px solid #e2e8f0;border-radius:16px;text-align:center;";
    cameraPanel.innerHTML = [
      "<div style='overflow:hidden;border-radius:12px;background:#101827;min-height:220px;display:flex;align-items:center;justify-content:center'>",
      "<video id='gs-rescue-camera-video' autoplay playsinline muted style='display:block;width:100%;max-height:52vh;min-height:220px;object-fit:contain;background:#101827'></video>",
      "</div>",
      "<div style='display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:12px'>",
      "<button type='button' class='gs-rescue-btn primary' id='gs-rescue-camera-capture' disabled>Capture photo</button>",
      "<button type='button' class='gs-rescue-btn' id='gs-rescue-camera-switch' hidden>Switch camera</button>",
      "<button type='button' class='gs-rescue-btn' id='gs-rescue-camera-cancel'>Cancel</button>",
      "</div>",
      "<p id='gs-rescue-camera-status' role='status' aria-live='polite' style='font-size:13px;color:#64748b;margin:10px 0 0'>Allow camera access when your browser asks.</p>"
    ].join("");
    byId("gs-rescue-empty").appendChild(cameraPanel);
    activeState.cameraStream = null;
    activeState.cameraDevices = [];
    activeState.cameraDeviceIndex = 0;
    byId("gs-rescue-close").addEventListener("click", closeRescue);
    root.addEventListener("click", (event) => { if (event.target === root) closeRescue(); });
    byId("gs-rescue-choose").addEventListener("click", () => byId("gs-rescue-file").click());
    const useNativeMobileCamera = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
    byId("gs-rescue-camera").addEventListener("click", () => { if (useNativeMobileCamera) byId("gs-rescue-camera-file").click(); else startCamera(); });
    byId("gs-rescue-replace").addEventListener("click", () => byId("gs-rescue-file").click());
    byId("gs-rescue-pdf-replace").addEventListener("click", () => byId("gs-rescue-camera-file").click());
    byId("gs-rescue-file").addEventListener("change", (e) => { if (e.target.files && e.target.files[0]) loadFile(e.target.files[0]); e.target.value = ""; });
    byId("gs-rescue-camera-file").addEventListener("change", (e) => { if (e.target.files && e.target.files[0]) loadFile(e.target.files[0]); e.target.value = ""; });
    byId("gs-rescue-camera-capture").addEventListener("click", captureCameraPhoto);
    byId("gs-rescue-camera-switch").addEventListener("click", switchCamera);
    byId("gs-rescue-camera-cancel").addEventListener("click", cancelCamera);
    byId("gs-rescue-auto").addEventListener("click", autoImprove);
    byId("gs-rescue-reset").addEventListener("click", resetControls);
    byId("gs-rescue-mark").addEventListener("click", toggleMarking);
    byId("gs-rescue-clear-marks").addEventListener("click", clearMarks);
    byId("gs-rescue-download").addEventListener("click", downloadEnhanced);
    byId("gs-rescue-export-report").addEventListener("click", downloadReport);
    ["gs-rescue-bright","gs-rescue-contrast-control","gs-rescue-sharp","gs-rescue-gray","gs-rescue-invert"].forEach((id) => {
      byId(id).addEventListener("input", updateControls);
      byId(id).addEventListener("change", updateControls);
    });
    const damage = byId("gs-rescue-damage");
    damage.addEventListener("pointerdown", (e) => {
      if (!activeState || !activeState.marking) return;
      e.preventDefault();
      damage.setPointerCapture(e.pointerId);
      activeState.pointerDown = true;
      activeState.currentStroke = [];
      activeState.marks.push(activeState.currentStroke);
      addPoint(e);
    });
    damage.addEventListener("pointermove", (e) => { if (activeState && activeState.pointerDown) addPoint(e); });
    ["pointerup","pointercancel","lostpointercapture"].forEach((type) => damage.addEventListener(type, () => {
      if (activeState) { activeState.pointerDown = false; activeState.currentStroke = null; drawMarks(); updateMarkButton(); }
    }));
    root.addEventListener("keydown", (e) => { if (e.key === "Escape") closeRescue(); });
    root.querySelector("#gs-rescue-download").disabled = true;
  }

  function setCameraPanelVisible(visible) {
    const panel = document.getElementById("gs-rescue-camera-panel");
    const empty = document.getElementById("gs-rescue-empty");
    if (!panel || !empty) return;
    panel.style.display = visible ? "block" : "none";
    if (empty.firstElementChild) empty.firstElementChild.style.display = visible ? "none" : "";
  }

  function stopCamera() {
    if (!activeState || !activeState.cameraStream) return;
    activeState.cameraStream.getTracks().forEach((track) => track.stop());
    activeState.cameraStream = null;
    const video = document.getElementById("gs-rescue-camera-video");
    if (video) { video.pause(); video.srcObject = null; }
  }

  async function startCamera(deviceId) {
    if (!activeState) return;
    setCameraPanelVisible(true);
    const video = document.getElementById("gs-rescue-camera-video");
    const capture = document.getElementById("gs-rescue-camera-capture");
    const switchButton = document.getElementById("gs-rescue-camera-switch");
    const status = document.getElementById("gs-rescue-camera-status");
    capture.disabled = true;
    switchButton.hidden = true;
    status.textContent = "Requesting webcam access… allow the permission prompt in your browser.";
    setBottom("Requesting webcam permission…");
    stopCamera();
    try {
      if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("This browser cannot access the webcam here. Use Choose document to upload a photo instead.");
      }
      const videoOptions = deviceId
        ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
        : { facingMode: { ideal: "user" }, width: { ideal: 1920 }, height: { ideal: 1080 } };
      const stream = await navigator.mediaDevices.getUserMedia({ video: videoOptions, audio: false });
      if (!activeState) { stream.getTracks().forEach((track) => track.stop()); return; }
      activeState.cameraStream = stream;
      video.srcObject = stream;
      await video.play();
      capture.disabled = false;
      status.textContent = "Webcam is live. Place the full document inside the frame, then capture it.";
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      activeState.cameraDevices = devices.filter((item) => item.kind === "videoinput");
      const currentId = stream.getVideoTracks()[0] && stream.getVideoTracks()[0].getSettings().deviceId;
      const currentIndex = activeState.cameraDevices.findIndex((item) => item.deviceId === currentId);
      activeState.cameraDeviceIndex = currentIndex >= 0 ? currentIndex : 0;
      switchButton.hidden = activeState.cameraDevices.length < 2;
      setBottom("Webcam ready · capture the document when it is in focus");
    } catch (error) {
      stopCamera();
      let message = error && error.message ? error.message : "Could not start the webcam.";
      if (error && (error.name === "NotAllowedError" || error.name === "PermissionDeniedError")) message = "Camera permission was blocked. Allow camera access for this site in your browser, then press Take photo again.";
      else if (error && error.name === "NotFoundError") message = "No webcam was found on this PC. Connect a camera or use Choose document to upload a photo.";
      else if (error && (error.name === "NotReadableError" || error.name === "AbortError")) message = "The webcam may be in use by another app. Close that app and try again.";
      status.textContent = message;
      setBottom(message);
    }
  }

  async function switchCamera() {
    if (!activeState || activeState.cameraDevices.length < 2) return;
    activeState.cameraDeviceIndex = (activeState.cameraDeviceIndex + 1) % activeState.cameraDevices.length;
    await startCamera(activeState.cameraDevices[activeState.cameraDeviceIndex].deviceId);
  }

  function cancelCamera() {
    stopCamera();
    setCameraPanelVisible(false);
    setBottom("Camera closed · choose a document or try again");
  }

  function captureCameraPhoto() {
    if (!activeState) return;
    const video = document.getElementById("gs-rescue-camera-video");
    if (!video || !video.videoWidth || !video.videoHeight) { setBottom("Wait for the webcam image to appear, then capture again."); return; }
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 3000 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob || !activeState) { setBottom("Could not capture the webcam image. Try again."); return; }
      const photo = new File([blob], "sahayak-webcam-" + Date.now() + ".jpg", { type: "image/jpeg", lastModified: Date.now() });
      stopCamera();
      setCameraPanelVisible(false);
      loadFile(photo);
    }, "image/jpeg", 0.95);
  }
  async function loadFile(file) {
    if (!activeState) return;
    stopCamera();
    setCameraPanelVisible(false);
    if (file.size > 15 * 1024 * 1024) {
      setBottom("File exceeds 15 MB. Choose a smaller image.");
      return;
    }
    if (activeState.url) URL.revokeObjectURL(activeState.url);
    activeState.file = file;
    activeState.url = URL.createObjectURL(file);
    activeState.marks = [];
    activeState.marking = false;
    document.getElementById("gs-rescue-file-label").textContent = file.name;
    document.getElementById("gs-rescue-bottom-status").textContent = "File selected";
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    document.getElementById("gs-rescue-empty").style.display = "none";
    document.getElementById("gs-rescue-preview").style.display = isPdf ? "none" : "block";
    document.getElementById("gs-rescue-pdf").style.display = isPdf ? "block" : "none";
    if (isPdf) {
      document.getElementById("gs-rescue-pdf-open").href = activeState.url;
      document.getElementById("gs-rescue-quality-empty").style.display = "block";
      document.getElementById("gs-rescue-quality").style.display = "none";
      setBottom("PDF attached · page-image enhancement not available in this preview");
      return;
    }
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      setBottom("Unsupported image type. Choose JPG, PNG or WEBP.");
      return;
    }
    setBottom("Analysing image quality…");
    const img = new Image();
    img.onload = () => {
      if (!activeState || !activeState.file) return;
      const maxEdge = 1800;
      const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
      const width = Math.max(1, Math.round(img.naturalWidth * scale));
      const height = Math.max(1, Math.round(img.naturalHeight * scale));
      const original = document.getElementById("gs-rescue-original");
      const enhanced = document.getElementById("gs-rescue-enhanced");
      const damage = document.getElementById("gs-rescue-damage");
      [original, enhanced, damage].forEach((canvas) => { canvas.width = width; canvas.height = height; });
      const ctx = original.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, width, height);
      activeState.width = width;
      activeState.height = height;
      activeState.pixels = ctx.getImageData(0, 0, width, height);
      activeState.controls = { brightness: 0, contrast: 100, sharpness: 15, gray: false, invert: false };
      syncControls();
      activeState.quality = estimateQuality(activeState.pixels);
      renderQuality(activeState.quality);
      applyEnhancements();
      drawMarks();
      document.getElementById("gs-rescue-dimensions").textContent = width + " × " + height + " px · " + formatBytes(file.size);
      document.getElementById("gs-rescue-download").disabled = false;
      document.getElementById("gs-rescue-export-report").disabled = false;
      document.getElementById("gs-step-enhance").classList.add("active");
      document.getElementById("gs-step-review").classList.add("active");
      setBottom("Quality report ready · adjustments run on this device");
      URL.revokeObjectURL(activeState.url);
      activeState.url = null;
    };
    img.onerror = () => setBottom("Could not open this image. Try another photo or export the PDF page as JPG.");
    img.src = activeState.url;
  }

  function formatBytes(bytes) {
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function estimateQuality(imageData) {
    const w = imageData.width, h = imageData.height, d = imageData.data;
    const step = Math.max(1, Math.floor(Math.sqrt((w * h) / 50000)));
    let sum = 0, sumSq = 0, count = 0, edge = 0, edgeCount = 0;
    let previous = null;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const i = (y * w + x) * 4;
        const lum = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        sum += lum; sumSq += lum * lum; count++;
        if (x >= step) {
          const j = (y * w + (x - step)) * 4;
          const left = 0.2126 * d[j] + 0.7152 * d[j + 1] + 0.0722 * d[j + 2];
          edge += Math.abs(lum - left); edgeCount++;
        }
        if (y >= step) {
          const j = ((y - step) * w + x) * 4;
          const above = 0.2126 * d[j] + 0.7152 * d[j + 1] + 0.0722 * d[j + 2];
          edge += Math.abs(lum - above); edgeCount++;
        }
        previous = lum;
      }
    }
    const brightness = sum / Math.max(1, count);
    const contrast = Math.sqrt(Math.max(0, sumSq / Math.max(1, count) - brightness * brightness));
    const edgeClarity = edge / Math.max(1, edgeCount);
    const lightScore = Math.max(0, 1 - Math.abs(brightness - 136) / 136);
    const contrastScore = Math.min(1, contrast / 64);
    const edgeScore = Math.min(1, edgeClarity / 34);
    const score = Math.round((lightScore * .34 + contrastScore * .33 + edgeScore * .33) * 100);
    const flags = [];
    if (brightness < 76) flags.push({ text: "Image looks underexposed", tone: "warn" });
    else if (brightness > 224) flags.push({ text: "Possible glare or overexposure", tone: "warn" });
    else flags.push({ text: "Overall light level looks usable", tone: "good" });
    if (contrast < 32) flags.push({ text: "Low contrast · faint writing may be hard to read", tone: "warn" });
    else flags.push({ text: "Contrast is within a workable range", tone: "good" });
    if (edgeClarity < 10) flags.push({ text: "Possible blur · inspect small numbers carefully", tone: "warn" });
    else flags.push({ text: "Text edges are visible in this image", tone: "good" });
    flags.push({ text: "Torn or missing paper must be marked and reviewed manually", tone: "warn" });
    return { score, brightness: Math.round(brightness), contrast: Math.round(contrast), edge: Math.round(edgeClarity), flags };
  }

  function renderQuality(q) {
    document.getElementById("gs-rescue-quality-empty").style.display = "none";
    document.getElementById("gs-rescue-quality").style.display = "block";
    document.getElementById("gs-rescue-score").innerHTML = q.score + "<small>/100</small>";
    document.getElementById("gs-rescue-brightness").textContent = q.brightness + "/255";
    document.getElementById("gs-rescue-contrast").textContent = q.contrast;
    document.getElementById("gs-rescue-edges").textContent = q.edge;
    document.getElementById("gs-rescue-quality-summary").textContent = q.score >= 76 ? "Image looks reasonably clear" : q.score >= 48 ? "Some areas may need enhancement" : "Image needs careful review";
    document.getElementById("gs-rescue-quality-note").textContent = "Estimated from pixel brightness, contrast and edge variation. Not OCR confidence, authenticity or legal verification.";
    document.getElementById("gs-rescue-flags").innerHTML = q.flags.map((f) => "<div class='gs-rescue-flag " + f.tone + "'><i></i>" + f.text + "</div>").join("");
  }

  function syncControls() {
    if (!activeState) return;
    const c = activeState.controls;
    document.getElementById("gs-rescue-bright").value = String(c.brightness);
    document.getElementById("gs-rescue-contrast-control").value = String(c.contrast);
    document.getElementById("gs-rescue-sharp").value = String(c.sharpness);
    document.getElementById("gs-rescue-gray").checked = c.gray;
    document.getElementById("gs-rescue-invert").checked = c.invert;
    document.getElementById("gs-rescue-bright-value").textContent = String(c.brightness);
    document.getElementById("gs-rescue-contrast-value").textContent = c.contrast + "%";
    document.getElementById("gs-rescue-sharp-value").textContent = c.sharpness + "%";
  }

  function updateControls() {
    if (!activeState) return;
    const c = activeState.controls;
    c.brightness = Number(document.getElementById("gs-rescue-bright").value);
    c.contrast = Number(document.getElementById("gs-rescue-contrast-control").value);
    c.sharpness = Number(document.getElementById("gs-rescue-sharp").value);
    c.gray = document.getElementById("gs-rescue-gray").checked;
    c.invert = document.getElementById("gs-rescue-invert").checked;
    syncControls();
    applyEnhancements();
  }

  function autoImprove() {
    if (!activeState || !activeState.pixels) return;
    const q = activeState.quality;
    activeState.controls.brightness = q.brightness < 100 ? 12 : q.brightness > 205 ? -8 : 2;
    activeState.controls.contrast = q.contrast < 48 ? 136 : 118;
    activeState.controls.sharpness = q.edge < 13 ? 36 : 22;
    activeState.controls.gray = false;
    activeState.controls.invert = false;
    syncControls();
    applyEnhancements();
    setBottom("Suggested image adjustments applied · compare both previews");
  }

  function resetControls() {
    if (!activeState) return;
    activeState.controls = { brightness: 0, contrast: 100, sharpness: 15, gray: false, invert: false };
    syncControls();
    applyEnhancements();
    setBottom("Adjustments reset to the original image");
  }

  function applyEnhancements() {
    if (!activeState || !activeState.pixels) return;
    const src = activeState.pixels.data;
    const w = activeState.width, h = activeState.height, c = activeState.controls;
    const out = new ImageData(new Uint8ClampedArray(src), w, h);
    const d = out.data;
    const contrastFactor = (259 * (c.contrast + 255)) / (255 * (259 - c.contrast));
    const brightness = c.brightness * 2.1;
    for (let i = 0; i < d.length; i += 4) {
      let r = contrastFactor * (d[i] - 128) + 128 + brightness;
      let g = contrastFactor * (d[i + 1] - 128) + 128 + brightness;
      let b = contrastFactor * (d[i + 2] - 128) + 128 + brightness;
      if (c.gray) {
        const y = .2126 * r + .7152 * g + .0722 * b;
        r = y; g = y; b = y;
      }
      if (c.invert) { r = 255 - r; g = 255 - g; b = 255 - b; }
      d[i] = Math.max(0, Math.min(255, r));
      d[i + 1] = Math.max(0, Math.min(255, g));
      d[i + 2] = Math.max(0, Math.min(255, b));
    }
    if (c.sharpness > 0 && w > 2 && h > 2) {
      const base = new Uint8ClampedArray(d);
      const strength = c.sharpness / 100 * .85;
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = (y * w + x) * 4;
          for (let ch = 0; ch < 3; ch++) {
            const avg = (base[i - 4 + ch] + base[i + 4 + ch] + base[i - w * 4 + ch] + base[i + w * 4 + ch]) / 4;
            d[i + ch] = Math.max(0, Math.min(255, base[i + ch] + (base[i + ch] - avg) * strength));
          }
        }
      }
    }
    const canvas = document.getElementById("gs-rescue-enhanced");
    const ctx = canvas.getContext("2d");
    ctx.putImageData(out, 0, 0);
    document.getElementById("gs-step-enhance").classList.add("active");
  }

  function addPoint(event) {
    const canvas = document.getElementById("gs-rescue-damage");
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (!activeState || !activeState.currentStroke) return;
    activeState.currentStroke.push([Math.max(0,Math.min(1,x)),Math.max(0,Math.min(1,y))]);
    drawMarks();
  }

  function drawMarks() {
    if (!activeState) return;
    const canvas = document.getElementById("gs-rescue-damage");
    if (!canvas || !canvas.width) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    activeState.marks.forEach((stroke) => {
      if (!stroke.length) return;
      ctx.beginPath();
      ctx.moveTo(stroke[0][0] * canvas.width, stroke[0][1] * canvas.height);
      stroke.slice(1).forEach((p) => ctx.lineTo(p[0] * canvas.width, p[1] * canvas.height));
      ctx.lineWidth = Math.max(5, canvas.width / 90);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(190,55,42,.88)";
      ctx.stroke();
      ctx.fillStyle = "rgba(190,55,42,.16)";
      ctx.lineTo(stroke[0][0] * canvas.width, stroke[0][1] * canvas.height);
      ctx.fill();
    });
    updateMarkButton();
  }

  function toggleMarking() {
    if (!activeState || !activeState.pixels) {
      setBottom("Upload a page image before marking damage");
      return;
    }
    activeState.marking = !activeState.marking;
    const canvas = document.getElementById("gs-rescue-damage");
    canvas.classList.toggle("marking", activeState.marking);
    document.getElementById("gs-rescue-mark").classList.toggle("primary", activeState.marking);
    updateMarkButton();
  }

  function updateMarkButton() {
    if (!activeState) return;
    const button = document.getElementById("gs-rescue-mark");
    button.textContent = activeState.marking ? "Done marking" : "Mark area";
    const count = activeState.marks.filter((s) => s.length > 2).length;
    document.getElementById("gs-rescue-bottom-status").textContent = count ? count + " damaged area mark(s) · annotation only" : (activeState.marking ? "Draw on the original to mark damage" : "Image preview ready");
  }

  function clearMarks() {
    if (!activeState) return;
    activeState.marks = [];
    drawMarks();
    setBottom("Damage annotations cleared");
  }

  function setBottom(text) {
    const el = document.getElementById("gs-rescue-bottom-status");
    if (el) el.textContent = text;
  }

  function downloadEnhanced() {
    if (!activeState || !activeState.pixels) return;
    const canvas = document.getElementById("gs-rescue-enhanced");
    canvas.toBlob((blob) => {
      if (!blob) { setBottom("Could not export enhanced image"); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const base = (activeState.file?.name || "document").replace(/\.[^.]+$/,"");
      a.href = url;
      a.download = base + "_sahayak-enhanced.jpg";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setBottom("Enhanced copy downloaded · original remains unchanged");
    }, "image/jpeg", .94);
  }

  function downloadReport() {
    if (!activeState || !activeState.quality) return;
    const report = {
      product: "Gram Saathi · Sahayak Document Rescue",
      mode: "local browser preview",
      fileName: activeState.file?.name || null,
      imageSize: { width: activeState.width, height: activeState.height },
      estimatedImageQuality: activeState.quality,
      adjustments: activeState.controls,
      manuallyMarkedDamageRegions: activeState.marks.map((stroke, index) => ({ region: index + 1, pointsNormalized: stroke })),
      limitations: [
        "Quality metrics are heuristic image indicators, not OCR confidence or authenticity.",
        "Manual marks identify areas for review; they do not restore or reconstruct missing content.",
        "No OCR extraction has been performed and no fields have been saved to the case."
      ]
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sahayak-document-rescue-review.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setBottom("Review note downloaded");
  }

  function observeScanScreen() {
    installEntry();
    const observer = new MutationObserver(() => installEntry());
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("popstate", () => window.setTimeout(installEntry, 150));
    window.setInterval(installEntry, 1800);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", observeScanScreen, { once: true });
  } else {
    observeScanScreen();
  }
})();
