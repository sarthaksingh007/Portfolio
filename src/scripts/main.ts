// All client-side behaviour of the page. No framework; the page is complete
// without this file (see the no-script notes in the components).

import { initInstrument } from './instrument';
import { bootScene } from '../scene/boot';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const smooth: ScrollBehavior = reduceMotion ? 'auto' : 'smooth';

/** Run `fn` once, the first time `el` is at least `ratio` visible. */
function onceVisible(el: Element, ratio: number, fn: () => void): void {
  if (!('IntersectionObserver' in window)) {
    fn();
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        fn();
      }
    },
    { threshold: ratio },
  );
  io.observe(el);
}

// ------------------------------------------------------------ mobile menu

const menuButton = document.querySelector<HTMLButtonElement>('[data-menu]');
const nav = document.getElementById('nav');

if (menuButton && nav) {
  const isOpen = () => menuButton.getAttribute('aria-expanded') === 'true';
  const setOpen = (open: boolean) => {
    menuButton.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  };
  menuButton.addEventListener('click', () => setOpen(!isOpen()));
  nav.addEventListener('click', (event) => {
    if ((event.target as Element).closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false);
      menuButton.focus();
    }
  });
}

// ------------------------------------------------- current section in nav

const navLinks = [...document.querySelectorAll<HTMLAnchorElement>('[data-nav]')];

if (navLinks.length && 'IntersectionObserver' in window) {
  const linkFor = new Map(navLinks.map((a) => [a.hash.slice(1), a]));
  const spy = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const a of navLinks) a.removeAttribute('aria-current');
        linkFor.get(entry.target.id)?.setAttribute('aria-current', 'true');
      }
    },
    // A thin band a little above the middle of the screen decides the section.
    { rootMargin: '-40% 0px -55% 0px' },
  );
  document.querySelectorAll('main > section[id]').forEach((section) => spy.observe(section));
}

// ---------------------------------------------------------------- counters

function runCounter(el: HTMLElement): void {
  const target = Number(el.dataset.count);
  const final = el.textContent ?? '';
  if (!Number.isFinite(target) || reduceMotion) return;

  // Zero-padded like an odometer: the digit count never changes and the digits are
  // tabular, so the text keeps its width and nothing around it moves.
  const digits = final.replace(/\D/g, '').length;
  const grouped = final.includes(',');
  const format = (n: number) => {
    const padded = String(n).padStart(digits, '0');
    return grouped ? padded.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : padded;
  };

  const duration = 900;
  let start = 0;
  const frame = (now: number) => {
    if (!start) start = now;
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    if (p < 1) {
      el.textContent = format(Math.round(target * eased));
      requestAnimationFrame(frame);
    } else {
      el.textContent = final;
    }
  };
  el.textContent = format(0);
  requestAnimationFrame(frame);
}

document.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
  // Start at once for numbers already on screen, so the final value never flashes first.
  const rect = el.getBoundingClientRect();
  if (rect.top < window.innerHeight && rect.bottom > 0) runCounter(el);
  else onceVisible(el, 0.6, () => runCounter(el));
});

// -------------------------------------------------------------- query race

document.querySelectorAll<HTMLElement>('[data-race]').forEach((race) => {
  const speed = Number(race.dataset.speed) || 5;
  const run = () => {
    race.classList.add('is-run');
    if (reduceMotion) return;
    // A stopwatch on the slow bar; the fast one just shows its value.
    race.querySelectorAll<HTMLElement>('[data-race-val]').forEach((value) => {
      const seconds = Number(value.dataset.seconds);
      const final = value.dataset.final ?? value.textContent ?? '';
      const duration = (seconds / speed) * 1000;
      let start = 0;
      const frame = (now: number) => {
        if (!start) start = now;
        const p = Math.min(1, (now - start) / duration);
        value.textContent = p < 1 ? `${(seconds * p).toFixed(1)}s` : final;
        if (p < 1) requestAnimationFrame(frame);
      };
      value.textContent = '0.0s';
      requestAnimationFrame(frame);
    });
  };
  if (reduceMotion) run();
  else onceVisible(race, 0.5, run);
});

// --------------------------------------------------------------- ask panel

const ask = document.querySelector<HTMLElement>('[data-ask]');

if (ask) {
  const answers = ask.querySelector<HTMLElement>('[data-answers]');

  // A question was chosen here. The embedding window and the scene listen for this event;
  // `source` tells them it came from this panel (the window sends 'instrument').
  ask.addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement;
    if (input.name !== 'nyaya-question') return;
    const id = input.value;
    ask.dataset.activeQuestion = id;
    window.dispatchEvent(new CustomEvent('nyaya:question', { detail: { id, source: 'ask' } }));

    // Bring the answer into view when it starts off screen (phone layout, long answers).
    if (answers) {
      const top = answers.getBoundingClientRect().top;
      if (top < 56 || top > window.innerHeight * 0.55) {
        answers.scrollIntoView({ block: 'start', behavior: smooth });
      }
    }
  });

  // A citation chip opens and marks its source instead of jumping the page.
  let hitTimer = 0;
  ask.addEventListener('click', (event) => {
    const chip = (event.target as Element).closest<HTMLAnchorElement>('a[data-cite]');
    const source = chip?.dataset.cite ? document.getElementById(chip.dataset.cite) : null;
    if (!source) return;
    event.preventDefault();
    const details = source.querySelector('details');
    if (details) details.open = true;
    ask.querySelectorAll('.is-hit').forEach((el) => el.classList.remove('is-hit'));
    source.classList.add('is-hit');
    source.scrollIntoView({ block: 'nearest', behavior: smooth });
    window.clearTimeout(hitTimer);
    hitTimer = window.setTimeout(() => source.classList.remove('is-hit'), 2200);
  });
}

// ------------------------------------------------- embedding window + scene

initInstrument();
bootScene();
