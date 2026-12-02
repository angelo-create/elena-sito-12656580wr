'use strict';

for (const [wrapper, videoId, control, overlay] of [
  ['video-thumbnail-opt', 'hero-video-player-opt', 'video-controls-opt', 'video-overlay-opt'],
  ['video-thumbnail', 'hero-video', 'video-control', null]
]) {
  const thumbnail = document.getElementById(wrapper);
  const video = document.getElementById(videoId);
  if (!thumbnail || !video) continue;

  function play() {
    thumbnail.hidden = true;
    const customControls = document.getElementById(control);
    if (customControls) customControls.hidden = true;
    const videoOverlay = overlay && document.getElementById(overlay);
    if (videoOverlay) videoOverlay.hidden = true;
    video.controls = true;
    video.style.display = 'block';
    video.focus();
    video.play().catch(() => {});
  }

  thumbnail.tabIndex = 0;
  thumbnail.setAttribute('role', 'button');
  thumbnail.setAttribute('aria-label', 'Riproduci il video della sfida');
  thumbnail.addEventListener('click', play);
  thumbnail.addEventListener('keydown', event => {
    if (!['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    play();
  });
}

// Frecce della galleria prima e dopo (da computer; sul telefono si scorre col dito).
{
  const track = document.getElementById('s7g-proof-track');
  const buttons = document.querySelectorAll('.s7g-proof-nav');
  if (track && buttons.length) {
    const update = () => {
      const max = track.scrollWidth - track.clientWidth - 2;
      for (const button of buttons) {
        button.disabled = Number(button.dataset.dir) < 0 ? track.scrollLeft <= 2 : track.scrollLeft >= max;
      }
    };
    for (const button of buttons) {
      button.addEventListener('click', () => {
        track.scrollBy({ left: Number(button.dataset.dir) * track.clientWidth * 0.9, behavior: 'smooth' });
      });
    }
    track.addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();
  }
}
