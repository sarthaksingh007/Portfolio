// Controls of the embedding-space window: question list, topic legend, pipeline steps.
// They work on their own (with the still image) and tell the scene what to show when
// it is running. The scene never touches these elements; it only reads `ui`.

export interface UiState {
  /** Id of the chosen recorded question. The Ask panel's radio group is the record of it. */
  question: string;
  /** Pipeline step, 1 to 6. 3 is the resting cloud; 4 to 6 look at the chosen question. */
  step: number;
  /** Topic cluster shown on its own, or null. */
  cluster: number | null;
  /** Bumped by the reset control so the scene also drops the visitor's own rotation. */
  resets: number;
}

type Listener = (state: UiState, previous: UiState) => void;

const listeners = new Set<Listener>();
let state: UiState = { question: '', step: 3, cluster: null, resets: 0 };

export const ui = {
  get: (): UiState => state,
  set(patch: Partial<UiState>): void {
    const previous = state;
    const next = { ...state, ...patch };
    if (
      next.question === previous.question &&
      next.step === previous.step &&
      next.cluster === previous.cluster &&
      next.resets === previous.resets
    ) {
      return;
    }
    state = next;
    for (const fn of listeners) fn(state, previous);
  },
  on(fn: Listener): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

const isLive = () => document.documentElement.dataset.gl === 'live';

/**
 * Choose a recorded question from anywhere on the page. The radio button in the Ask
 * panel is checked and the page hears `nyaya:question`, exactly as if it had been clicked.
 */
export function chooseQuestion(id: string, source: 'ask' | 'instrument'): void {
  const ask = document.querySelector<HTMLElement>('[data-ask]');
  const radio = [...document.querySelectorAll<HTMLInputElement>('input[name="nyaya-question"]')].find(
    (input) => input.value === id,
  );
  if (radio && !radio.checked) radio.checked = true;
  if (ask) ask.dataset.activeQuestion = id;
  window.dispatchEvent(new CustomEvent('nyaya:question', { detail: { id, source } }));
}

export function initInstrument(): void {
  const found = document.querySelector<HTMLElement>('[data-inst]');
  if (!found) return;
  const root: HTMLElement = found;

  // ----------------------------------------------------------- questions
  // Without scripts the items are labels of the Ask panel's radio buttons. With scripts
  // they become real buttons, so they can be reached and pressed from the keyboard.
  const items: HTMLButtonElement[] = [];
  root.querySelectorAll<HTMLLabelElement>('label.iq').forEach((label) => {
    const button = document.createElement('button');
    button.type = 'button';
    for (const attr of [...label.attributes]) {
      if (attr.name !== 'for') button.setAttribute(attr.name, attr.value);
    }
    button.append(...label.childNodes);
    label.replaceWith(button);
    items.push(button);
  });
  const readouts = [...root.querySelectorAll<HTMLElement>('.read')];

  const checked = document.querySelector<HTMLInputElement>('input[name="nyaya-question"]:checked');
  state = { ...state, question: checked?.value ?? items[0]?.dataset.q ?? '' };

  for (const button of items) {
    button.addEventListener('click', () => {
      const id = button.dataset.q ?? '';
      // Pressing the current question again flies back to it.
      if (id === state.question) ui.set({ step: isLive() ? 4 : state.step });
      else chooseQuestion(id, 'instrument');
    });
  }

  window.addEventListener('nyaya:question', (event) => {
    const id = (event as CustomEvent<{ id: string }>).detail.id;
    ui.set({ question: id, step: isLive() ? 4 : state.step });
  });

  // -------------------------------------------------------------- legend
  const legend = root.querySelector<HTMLElement>('.inst__legend');
  const topics = [...root.querySelectorAll<HTMLButtonElement>('button[data-cluster]')];
  let pinned: number | null = null;
  let hovered: number | null = null;
  const applyCluster = () => ui.set({ cluster: hovered ?? pinned });

  for (const button of topics) {
    const id = Number(button.dataset.cluster);
    button.addEventListener('click', () => {
      pinned = pinned === id ? null : id;
      // A tap leaves no hover behind to undo.
      if (pinned === null) hovered = null;
      applyCluster();
      reflect();
    });
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      hovered = id;
      applyCluster();
    });
    button.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'mouse') return;
      hovered = null;
      applyCluster();
    });
    button.addEventListener('focus', () => {
      if (!button.matches(':focus-visible')) return;
      hovered = id;
      applyCluster();
    });
    button.addEventListener('blur', () => {
      hovered = null;
      applyCluster();
    });
  }

  // ---------------------------------------------------------------- tour
  const steps = [...root.querySelectorAll<HTMLButtonElement>('button[data-step]')];
  for (const button of steps) {
    button.addEventListener('click', () => ui.set({ step: Number(button.dataset.step) }));
  }

  root.querySelector('[data-reset]')?.addEventListener('click', () => {
    pinned = null;
    hovered = null;
    ui.set({ step: 3, cluster: null, resets: state.resets + 1 });
  });

  // "Read the checked answer": go to the Ask panel without leaving a hash behind.
  root.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-read-link]');
    const target = link ? document.querySelector('[data-answers]') ?? document.getElementById('ask') : null;
    if (!target) return;
    event.preventDefault();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  });

  // ------------------------------------------------------------- reflect
  function reflect(): void {
    root.dataset.step = String(state.step);
    root.toggleAttribute('data-focus', state.step >= 4);
    for (const button of items) {
      const on = button.dataset.q === state.question;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', String(on));
      // Phone layout: the list is one row; bring the chosen card into it (sideways only).
      const row = on ? button.closest('ul') : null;
      if (row && row.scrollWidth > row.clientWidth + 1) {
        const card = button.getBoundingClientRect();
        const box = row.getBoundingClientRect();
        if (card.left < box.left || card.right > box.right) {
          row.scrollTo({ left: row.scrollLeft + card.left - box.left - 10, behavior: 'auto' });
        }
      }
    }
    for (const readout of readouts) readout.classList.toggle('is-on', readout.dataset.q === state.question);
    for (const button of steps) button.setAttribute('aria-pressed', String(Number(button.dataset.step) === state.step));
    for (const button of topics) {
      const id = Number(button.dataset.cluster);
      button.setAttribute('aria-pressed', String(pinned === id));
      button.classList.toggle('is-iso', state.cluster === id);
    }
    legend?.toggleAttribute('data-isolated', state.cluster !== null);
  }
  ui.on(reflect);
  reflect();
}
