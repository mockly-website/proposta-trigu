// Barra in basso: si colora il tasto scelto, e segue la sezione che si sta guardando.
(function () {
  const links = Array.from(document.querySelectorAll('.bar a'));
  const sections = links.map((a) => document.querySelector(a.getAttribute('href')));
  let clicked = false;
  let timer;

  const mark = (index) => links.forEach((a, i) => {
    if (i === index) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
  const inView = () => sections.findIndex((el) => {
    const box = el.getBoundingClientRect();
    return box.top <= innerHeight / 2 && box.bottom > innerHeight / 2;
  });

  links.forEach((a, i) => a.addEventListener('click', () => {
    clicked = true; // finché la pagina scorre da sola resta il tasto premuto
    mark(i);
    clearTimeout(timer);
    timer = setTimeout(() => { clicked = false; }, 200);
  }));
  addEventListener('scroll', () => {
    if (clicked) {
      clearTimeout(timer);
      timer = setTimeout(() => { clicked = false; }, 200);
      return;
    }
    mark(inView());
  }, { passive: true });
  // su iPhone senza questo lo stato "premuto" non si vede
  document.addEventListener('touchstart', () => {}, { passive: true });
  mark(inView());
})();

// La pizza che gira: le miniature e "Cambia pizza" la scambiano, "Ferma" la blocca.
// Senza JavaScript gira lo stesso (è CSS), i comandi restano nascosti.
(function () {
  const spin = document.querySelector('.spin');
  const roll = spin.querySelector('.spin__roll');
  const img = spin.querySelector('.spin__pizza');
  const caption = spin.querySelector('.spin__caption');
  const pause = spin.querySelector('[data-pause]');
  const thumbs = Array.from(spin.querySelectorAll('.spin__thumb'));
  let current = 0;
  let wanted = 0;

  spin.querySelector('.spin__controls').hidden = false;

  function setPaused(paused) {
    spin.classList.toggle('is-paused', paused);
    pause.textContent = paused ? 'Gira' : 'Ferma';
  }

  function show(index) {
    wanted = index;
    const data = thumbs[index].dataset;
    const next = new Image();
    next.src = data.src;
    // la nuova pizza entra solo quando è pronta, così non si vede il piatto vuoto
    next.decode().catch(() => {}).then(() => {
      if (wanted !== index) return;
      current = index;
      thumbs.forEach((t, i) => t.setAttribute('aria-pressed', String(i === index)));
      roll.classList.remove('is-new');
      img.style.animation = 'none';
      img.src = data.src;
      img.alt = data.alt;
      caption.textContent = data.caption;
      void roll.offsetWidth; // fa ripartire le animazioni da capo
      img.style.animation = '';
      roll.classList.add('is-new');
      setPaused(false);
    });
  }

  thumbs.forEach((t, i) => t.addEventListener('click', () => { if (i !== current) show(i); }));
  spin.querySelector('[data-next]').addEventListener('click', () => show((wanted + 1) % thumbs.length));
  pause.addEventListener('click', () => setPaused(!spin.classList.contains('is-paused')));
})();

// Copertina: il piatto prende l'altezza che resta sotto logo e parole (vedi --piatto-su in style.css).
(function () {
  const spin = document.querySelector('.spin');
  if (!spin) return;
  const set = () => document.documentElement.style.setProperty('--piatto-su', Math.round(spin.getBoundingClientRect().top + scrollY) + 'px');
  set();
  addEventListener('resize', set);
  if (document.fonts) document.fonts.ready.then(set);
})();
