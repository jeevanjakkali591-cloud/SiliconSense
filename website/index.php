<?php
$nextPageExists = file_exists(__DIR__ . '/analysis-input.php');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SiliconSense — Approximate 8-Bit Multiplier Platform</title>
  <link rel="stylesheet" href="assets/css/style.css" />
</head>
<body data-next-exists="<?php echo $nextPageExists ? 'true' : 'false'; ?>">
  <main class="splash-stage" id="splash-stage">
    <!-- Full-screen 3D WebGL viewport -->
    <div id="webgl-container" class="webgl-container" aria-hidden="true"></div>

    <!-- Accessible SVG fallback when WebGL is unavailable -->
    <div id="svg-fallback" class="svg-fallback" hidden>
      <div class="fallback-inner">
        <div class="fallback-brand" aria-label="SiliconSense">
          <span class="brand-silicon">Silicon</span><span class="brand-sense">Sense</span>
        </div>

        <svg viewBox="0 0 560 320" class="fallback-svg" role="img" aria-label="Silicon chip connected to a neural network brain">
          <defs>
            <linearGradient id="chipBody" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#18284e" />
              <stop offset="100%" stop-color="#0d152a" />
            </linearGradient>
            <linearGradient id="beamGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#7f9bff" stop-opacity="0.85" />
              <stop offset="100%" stop-color="#e0904f" stop-opacity="0.75" />
            </linearGradient>
          </defs>

          <!-- Data beams from brain to chip -->
          <g stroke="url(#beamGrad)" stroke-width="1.6" stroke-dasharray="4 3">
            <line x1="220" y1="145" x2="225" y2="210" />
            <line x1="255" y1="152" x2="255" y2="210" />
            <line x1="280" y1="154" x2="280" y2="210" />
            <line x1="305" y1="152" x2="305" y2="210" />
            <line x1="340" y1="145" x2="335" y2="210" />
          </g>

          <!-- Two-hemisphere neural brain -->
          <g stroke="#7f9bff" stroke-opacity="0.45" stroke-width="1">
            <line x1="215" y1="88" x2="245" y2="62" />
            <line x1="245" y1="62" x2="272" y2="78" />
            <line x1="215" y1="88" x2="232" y2="122" />
            <line x1="232" y1="122" x2="268" y2="112" />
            <line x1="245" y1="62" x2="268" y2="112" />
            <line x1="288" y1="78" x2="315" y2="62" />
            <line x1="315" y1="62" x2="345" y2="88" />
            <line x1="345" y1="88" x2="328" y2="122" />
            <line x1="328" y1="122" x2="292" y2="112" />
            <line x1="315" y1="62" x2="292" y2="112" />
            <line x1="272" y1="78" x2="288" y2="78" />
            <line x1="268" y1="112" x2="292" y2="112" />
          </g>
          <g fill="#7f9bff">
            <circle cx="215" cy="88" r="4" />
            <circle cx="245" cy="62" r="4.5" />
            <circle cx="272" cy="78" r="4" />
            <circle cx="232" cy="122" r="4" />
            <circle cx="268" cy="112" r="4.5" />
            <circle cx="288" cy="78" r="4" />
            <circle cx="315" cy="62" r="4.5" />
            <circle cx="345" cy="88" r="4" />
            <circle cx="328" cy="122" r="4" />
            <circle cx="292" cy="112" r="4.5" />
          </g>
          <g fill="#e0904f">
            <circle cx="230" cy="96" r="3.2" />
            <circle cx="256" cy="86" r="3.2" />
            <circle cx="304" cy="86" r="3.2" />
            <circle cx="330" cy="96" r="3.2" />
          </g>

          <!-- Gold pins around the silicon chip -->
          <g fill="#d4af37">
            <rect x="204" y="200" width="8" height="12" rx="1" />
            <rect x="234" y="200" width="8" height="12" rx="1" />
            <rect x="264" y="200" width="8" height="12" rx="1" />
            <rect x="294" y="200" width="8" height="12" rx="1" />
            <rect x="324" y="200" width="8" height="12" rx="1" />
            <rect x="348" y="200" width="8" height="12" rx="1" />
            <rect x="204" y="286" width="8" height="12" rx="1" />
            <rect x="234" y="286" width="8" height="12" rx="1" />
            <rect x="264" y="286" width="8" height="12" rx="1" />
            <rect x="294" y="286" width="8" height="12" rx="1" />
            <rect x="324" y="286" width="8" height="12" rx="1" />
            <rect x="348" y="286" width="8" height="12" rx="1" />
          </g>

          <!-- Silicon die with copper edge and glowing traces -->
          <rect x="188" y="210" width="184" height="78" rx="6" fill="url(#chipBody)" stroke="#e0904f" stroke-width="2.5" />
          <g stroke="#7f9bff" stroke-opacity="0.7" stroke-width="1.4" fill="none">
            <path d="M 206 230 H 254 L 266 244 H 348" />
            <path d="M 206 250 H 290 L 304 264 H 352" />
            <path d="M 206 270 H 262 L 274 256 H 332" />
          </g>
        </svg>
      </div>
    </div>

    <!-- Copper fade overlay for Continue transition -->
    <div id="copper-fade" class="copper-fade" aria-hidden="true"></div>

    <!-- Top utility controls: Skip intro & Reduce motion -->
    <header class="top-bar">
      <button type="button" id="skip-intro-btn" class="skip-link">
        Skip intro
      </button>

      <button
        type="button"
        id="reduce-motion-toggle"
        class="motion-toggle"
        aria-pressed="false"
      >
        <span class="motion-box" aria-hidden="true"></span>
        <span>Reduce motion</span>
      </button>
    </header>

    <!-- Bottom centered editorial overlay (fades in after 3D sequence) -->
    <section class="splash-overlay" aria-label="Platform introduction">
      <h1 class="sr-only">SiliconSense</h1>

      <p class="splash-subtitle anim-ui">
        ML-Based Prediction of Area &amp; Accuracy: a web-based analysis platform for studying approximate 8-bit multipliers using circuit analysis and machine learning.
      </p>

      <ul class="tag-row anim-ui" aria-label="Platform disciplines">
        <li class="tag-chip">8-Bit Multiplier</li>
        <li class="tag-chip">Machine Learning</li>
        <li class="tag-chip">VLSI Analysis</li>
      </ul>

      <div class="continue-wrap anim-ui">
        <button type="button" id="continue-btn" class="continue-btn">
          <span>Continue</span>
          <svg class="btn-arrow" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M4 10h12m0 0-4.5-4.5M16 10l-4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>

        <div id="nav-notice" class="nav-notice" role="status" aria-live="polite" hidden>
          <span>Next page is not built yet</span>
          <button type="button" id="reset-view-btn" class="notice-reset">Reset view</button>
        </div>
      </div>
    </section>
  </main>

  <!-- Offline vendor bundles -->
  <script src="assets/vendor/three.min.js"></script>
  <script src="assets/vendor/gsap.min.js"></script>
  <script src="assets/js/scene.js"></script>
  <script src="assets/js/intro.js"></script>
</body>
</html>
