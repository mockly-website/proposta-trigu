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

// Copertina: il forno prende l'altezza che resta sotto logo e parole (vedi --forno-su in style.css).
(function () {
  const oven = document.querySelector('.oven');
  if (!oven) return;
  const set = () => document.documentElement.style.setProperty('--forno-su', Math.round(oven.getBoundingClientRect().top + scrollY + 24) + 'px');
  set();
  addEventListener('resize', set);
  if (document.fonts) document.fonts.ready.then(set);
})();
