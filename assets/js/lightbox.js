// Click a project figure to view it enlarged. Click the enlarged image to
// toggle actual size; Esc, the close button, or the backdrop closes it.
(function () {
  var imgs = document.querySelectorAll('.project figure img');
  if (!imgs.length || typeof HTMLDialogElement !== 'function') return;

  var dlg = document.createElement('dialog');
  dlg.className = 'lightbox';
  dlg.setAttribute('aria-label', 'Enlarged image');
  dlg.innerHTML =
    '<button type="button" class="lightbox-close" aria-label="Close">&times;</button>' +
    '<div class="lightbox-stage"><img alt=""></div>' +
    '<p class="lightbox-caption"></p>';
  document.body.appendChild(dlg);

  var stage = dlg.querySelector('.lightbox-stage');
  var big = dlg.querySelector('img');
  var cap = dlg.querySelector('.lightbox-caption');

  function updateZoomable() {
    var fits = big.naturalWidth <= big.clientWidth + 1 && big.naturalHeight <= big.clientHeight + 1;
    dlg.classList.toggle('can-zoom', !fits || dlg.classList.contains('zoomed'));
  }

  function open(img) {
    var fc = img.closest('figure').querySelector('figcaption');
    dlg.classList.remove('zoomed', 'can-zoom');
    big.src = img.currentSrc || img.src;
    big.alt = img.alt;
    cap.textContent = fc ? fc.textContent : '';
    cap.hidden = !fc;
    dlg.showModal();
    stage.scrollTo(0, 0);
    if (big.complete) updateZoomable(); else big.onload = updateZoomable;
  }

  imgs.forEach(function (img) {
    img.classList.add('zoomable');
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-haspopup', 'dialog');
    img.title = 'Click to enlarge';
    img.addEventListener('click', function () { open(img); });
    img.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(img); }
    });
  });

  big.addEventListener('click', function () {
    if (!dlg.classList.contains('can-zoom')) return;
    dlg.classList.toggle('zoomed');
    if (!dlg.classList.contains('zoomed')) stage.scrollTo(0, 0);
  });
  dlg.addEventListener('click', function (e) {
    if (e.target === dlg || e.target === stage) dlg.close();
  });
  dlg.querySelector('.lightbox-close').addEventListener('click', function () { dlg.close(); });
  window.addEventListener('resize', function () { if (dlg.open) updateZoomable(); });
})();
