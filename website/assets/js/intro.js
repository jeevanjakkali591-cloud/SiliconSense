(function () {
  'use strict';

  var container = document.getElementById('webgl-container');
  var fallback = document.getElementById('svg-fallback');
  var skipBtn = document.getElementById('skip-intro-btn');
  var motionToggle = document.getElementById('reduce-motion-toggle');
  var continueBtn = document.getElementById('continue-btn');
  var navNotice = document.getElementById('nav-notice');
  var resetViewBtn = document.getElementById('reset-view-btn');
  var copperFade = document.getElementById('copper-fade');
  var uiItems = document.querySelectorAll('.anim-ui');

  var mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduceMotion = mediaQuery.matches;
  var introPlayed = false;
  var introCompleted = false;
  var introTl = null;

  function showFallback() {
    if (container) container.hidden = true;
    if (fallback) fallback.hidden = false;
    if (skipBtn) skipBtn.hidden = true;
    for (var i = 0; i < uiItems.length; i++) {
      uiItems[i].style.opacity = '1';
      uiItems[i].style.transform = 'none';
    }
  }

  var sceneCtrl = null;
  if (typeof window.createSiliconSenseScene === 'function') {
    sceneCtrl = window.createSiliconSenseScene({
      container: container,
      onFallback: showFallback,
    });
  } else {
    showFallback();
  }

  function finishUiImmediate() {
    introCompleted = true;
    if (skipBtn) skipBtn.hidden = true;
    if (typeof gsap !== 'undefined') {
      gsap.set(uiItems, { opacity: 1, y: 0, clearProps: 'transform' });
    } else {
      for (var i = 0; i < uiItems.length; i++) {
        uiItems[i].style.opacity = '1';
      }
    }
  }

  function applyReduceMotion(enabled) {
    reduceMotion = Boolean(enabled);
    if (motionToggle) {
      motionToggle.setAttribute('aria-pressed', reduceMotion ? 'true' : 'false');
    }

    if (reduceMotion) {
      if (introTl) {
        introTl.kill();
        introTl = null;
      }
      finishUiImmediate();
      if (sceneCtrl) {
        sceneCtrl.setFinalStaticPose();
        sceneCtrl.setReducedMotion(true);
      }
    } else if (sceneCtrl) {
      sceneCtrl.setReducedMotion(false);
    }
  }

  function runIntroSequence() {
    if (introPlayed) return;
    introPlayed = true;

    if (reduceMotion || typeof gsap === 'undefined' || !sceneCtrl) {
      applyReduceMotion(reduceMotion);
      if (!reduceMotion && sceneCtrl) {
        sceneCtrl.setFinalStaticPose();
        sceneCtrl.startLoop();
      }
      finishUiImmediate();
      return;
    }

    // Hide UI text until step 6
    gsap.set(uiItems, { opacity: 0, y: 14 });
    sceneCtrl.startLoop();

    introTl = gsap.timeline({
      onComplete: function () {
        introCompleted = true;
        if (skipBtn) skipBtn.hidden = true;
        introTl = null;
      },
    });

    var s = sceneCtrl.animState;

    // 1. Particles and thin circuit traces fade in (0.0s -> 1.0s)
    introTl.to(s, { particleOpacity: 1, duration: 0.95, ease: 'power2.out' }, 0);

    // 2. 3D "SiliconSense" assembles from scattered fragments and settles (0.55s -> 2.35s)
    introTl.to(s, { textOpacity: 1, duration: 0.45, ease: 'power1.out' }, 0.55);
    introTl.to(s, { textAssemble: 1, duration: 1.75, ease: 'power3.out' }, 0.6);

    // 3. Name moves up & back; 3D silicon chip rises from below (2.55s -> 3.85s)
    introTl.to(s, { textLift: 1, duration: 1.15, ease: 'power2.inOut' }, 2.55);
    introTl.to(s, { chipRise: 1, duration: 1.2, ease: 'power3.out' }, 2.75);

    // 4. Glowing 3D neural-network brain & data beams appear above chip (3.75s -> 5.05s)
    introTl.to(s, { brainReveal: 1, duration: 1.05, ease: 'back.out(1.25)' }, 3.75);
    introTl.to(s, { beamOpacity: 1, duration: 0.8, ease: 'power2.out' }, 4.25);

    // 6. Subtitle, three tag chips, and Continue button fade in sequentially (4.9s -> 6.0s)
    introTl.to(
      uiItems,
      {
        opacity: 1,
        y: 0,
        duration: 0.55,
        stagger: 0.22,
        ease: 'power2.out',
      },
      4.95
    );
  }

  function skipIntro() {
    if (introCompleted) return;
    if (introTl) {
      introTl.progress(1);
      introTl.kill();
      introTl = null;
    }
    if (sceneCtrl) {
      sceneCtrl.setFinalStaticPose();
    }
    finishUiImmediate();
  }

  if (skipBtn) {
    skipBtn.addEventListener('click', skipIntro);
  }

  if (motionToggle) {
    motionToggle.addEventListener('click', function () {
      applyReduceMotion(!reduceMotion);
    });
  }

  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', function (ev) {
      applyReduceMotion(ev.matches);
    });
  }

  function navigateOrNotify() {
    var existsAttr = document.body.getAttribute('data-next-exists') === 'true';
    if (existsAttr) {
      window.location.href = 'analysis-input.php';
      return;
    }
    fetch('analysis-input.php', { method: 'HEAD' })
      .then(function (res) {
        if (res.ok) {
          window.location.href = 'analysis-input.php';
        } else {
          if (navNotice) navNotice.hidden = false;
          if (continueBtn) continueBtn.disabled = false;
        }
      })
      .catch(function () {
        if (navNotice) navNotice.hidden = false;
        if (continueBtn) continueBtn.disabled = false;
      });
  }

  if (continueBtn) {
    continueBtn.addEventListener('click', function () {
      if (!introCompleted) {
        skipIntro();
      }
      continueBtn.disabled = true;
      if (navNotice) navNotice.hidden = true;

      if (reduceMotion || typeof gsap === 'undefined' || !sceneCtrl) {
        navigateOrNotify();
        return;
      }

      var diveTl = gsap.timeline({ onComplete: navigateOrNotify });
      diveTl.to(sceneCtrl.animState, { diveProgress: 1, duration: 0.65, ease: 'power2.in' }, 0);
      if (copperFade) {
        diveTl.to(copperFade, { opacity: 1, duration: 0.55, ease: 'power2.inOut' }, 0.15);
      }
    });
  }

  if (resetViewBtn) {
    resetViewBtn.addEventListener('click', function () {
      if (navNotice) navNotice.hidden = true;
      if (continueBtn) continueBtn.disabled = false;
      if (copperFade) {
        if (typeof gsap !== 'undefined') {
          gsap.to(copperFade, { opacity: 0, duration: 0.35 });
        } else {
          copperFade.style.opacity = '0';
        }
      }
      if (sceneCtrl) {
        sceneCtrl.resetCamera();
      }
    });
  }

  if (motionToggle) {
    motionToggle.setAttribute('aria-pressed', reduceMotion ? 'true' : 'false');
  }

  if (sceneCtrl) {
    sceneCtrl.ready.then(function (loaded) {
      if (!loaded) {
        showFallback();
        return;
      }
      runIntroSequence();
    });
  }
})();
