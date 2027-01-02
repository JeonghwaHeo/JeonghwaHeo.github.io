(() => {
  'use strict';
  const videos = [...document.querySelectorAll('video.paper-thumbnail')];
  if (!videos.length) return;
  const state = new Map(videos.map(video => [video, {visible: false, pending: false, blocked: false}]));
  const active = video => state.get(video).visible && document.visibilityState !== 'hidden';
  function update(video, userInitiated = false) {
    const s = state.get(video);
    if (!active(video)) {
      if (!video.paused || s.pending) video.pause();
      return;
    }
    if (!video.paused || s.pending || (s.blocked && !userInitiated)) return;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    s.pending = true;
    const result = video.play();
    Promise.resolve(result).then(() => {
      video.controls = false;
      s.blocked = false;
      if (!active(video)) video.pause();
    }).catch(error => {
      // Let a visitor start playback if browser settings disallow autoplay.
      if (active(video) && error && error.name === 'NotAllowedError') {
        s.blocked = true;
        video.controls = true;
      }
    }).finally(() => {
      s.pending = false;
    });
  }
  function setVisible(video, visible) {
    const s = state.get(video);
    if (visible !== s.visible) s.blocked = false;
    s.visible = visible;
    update(video);
  }
  for (const video of videos) {
    video.addEventListener('canplay', () => update(video));
    video.addEventListener('loadeddata', () => update(video));
    video.addEventListener('click', () => {
      if (video.paused && active(video)) {
        state.get(video).blocked = false;
        update(video, true);
      }
    });
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const e of entries) {
        // Start once a small portion is visible; stop when entirely offscreen.
        const s = state.get(e.target);
        setVisible(e.target, e.isIntersecting && (e.intersectionRatio >= 0.1 || s.visible));
      }
    }, {threshold: [0, 0.1]});
    videos.forEach(video => observer.observe(video));
  } else {
    const check = () => {
      for (const video of videos) {
        const r = video.getBoundingClientRect();
        setVisible(video, r.bottom > 0 && r.top < window.innerHeight);
      }
    };
    window.addEventListener('scroll', check, {passive: true});
    window.addEventListener('resize', check);
    check();
  }
  document.addEventListener('visibilitychange', () => videos.forEach(video => update(video)));
  window.addEventListener('pagehide', () => videos.forEach(video => video.pause()));
  window.addEventListener('pageshow', () => videos.forEach(video => {
    state.get(video).blocked = false;
    update(video);
  }));
})();
