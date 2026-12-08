/**
 * AnimateBox.dev — Wire Unpack (HTML/JS)
 * https://animatebox.dev
 *
 * Each line first shows only its content words, packed together with single
 * spaces. Then the line opens: content words slide apart (soft blur clearing
 * as they settle), small words rise into the gaps, and punctuation drops in
 * last — each stage resolves from blur into sharp type.
 *
 * © AnimateBox.dev — free / licensed use per product terms.
 */

/* Classic script — expects window.gsap + SplitText (file:// safe). */
const gsap = globalThis.gsap;
const SplitText = globalThis.SplitText;
if (!gsap) {
  throw new Error(
    "createWireUnpack: window.gsap missing — load ../vendor/gsap/dist/gsap.min.js first",
  );
}
if (!SplitText) {
  throw new Error(
    "createWireUnpack: window.SplitText missing — load ../vendor/gsap/dist/SplitText.min.js after gsap.min.js",
  );
}
gsap.registerPlugin(SplitText);

/** Function words a wire message typically leaves out (compared lowercase). */
const SMALL_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "but",
  "of",
  "to",
  "in",
  "on",
  "at",
  "by",
  "for",
  "as",
  "if",
  "is",
  "are",
  "was",
  "were",
  "be",
  "it",
  "its",
  "they",
  "their",
  "them",
  "with",
  "from",
  "into",
  "onto",
  "so",
  "no",
  "not",
  "that",
  "this",
  "then",
]);

const PUNCTUATION = /^[.,;:!?]$/;

const DEFAULTS = {
  /** Seconds between two letters of a content word */
  letter: 0.015,
  /** Seconds between the starts of two content words */
  word: 0.09,
  /** Seconds between the starts of two lines */
  line: 0.3,
  /** Seconds a content word's letters take to enter */
  enter: 0.35,
  /** Seconds after the last content word starts before unpack */
  open: 0.12,
  /** Seconds content words take to slide apart */
  slide: 0.65,
  /** Seconds between one content word's slide and the next */
  slideStagger: 0.025,
  /** Seconds into the slide when small-word letters start rising */
  rise: 0.15,
  /** Seconds between two rising letters */
  riseStagger: 0.015,
  /** Seconds after small words start before punctuation drops */
  punctuate: 0.3,
  /** Seconds between two punctuation marks */
  drop: 0.1,
  /** Seconds a small letter or punctuation mark takes to land */
  land: 0.45,
  /** Soft blur (px) on content letters as they enter */
  blurEnter: 8,
  /** Soft blur (px) while content words slide apart */
  blurSlide: 4,
  /** Soft blur (px) on small-word letters as they rise */
  blurRise: 6,
  /** Soft blur (px) on punctuation as it drops in */
  blurDrop: 5,
  /** Auto-play on create (honors reduced motion → show) */
  autoplay: true,
  /** Replay when the root is clicked */
  replayOnClick: true,
  /** Theme token applied as CSS variable */
  color: null,
};

/**
 * @param {number} px
 */
function blurFilter(px) {
  return `blur(${Math.max(0, px)}px)`;
}

/**
 * @param {HTMLElement} root
 * @param {typeof DEFAULTS} opts
 */
function applyTheme(root, opts) {
  if (opts.color) root.style.setProperty("--ab-wu-color", opts.color);
}

/**
 * @param {HTMLElement} el
 */
function createWord(el) {
  const chars = [...el.querySelectorAll(".ab-wire-unpack__char")];
  let end = chars.length;
  while (end > 0 && PUNCTUATION.test(chars[end - 1].textContent)) end -= 1;
  const letters = chars.slice(0, end);
  const punctuation = chars.slice(end);
  const isSmall = SMALL_WORDS.has(
    letters
      .map((char) => char.textContent)
      .join("")
      .toLowerCase(),
  );

  el.classList.toggle("ab-wire-unpack__word--small", isSmall);
  punctuation.forEach((char) =>
    char.classList.add("ab-wire-unpack__char--punctuation"),
  );
  return { el, letters, punctuation, isSmall };
}

/**
 * @param {HTMLElement | string} target
 * @param {Partial<typeof DEFAULTS>} options
 */
function createWireUnpack(target, options = {}) {
  const root =
    typeof target === "string" ? document.querySelector(target) : target;
  if (!root) throw new Error("createWireUnpack: root element not found");

  const opts = { ...DEFAULTS, ...options };
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  root.classList.add("ab-wire-unpack");
  root.dataset.animatebox = "wire-unpack";
  root.dataset.abBrand = "AnimateBox.dev";
  applyTheme(root, opts);

  const lineEls = [...root.querySelectorAll("[data-line]")];
  if (!lineEls.length) {
    throw new Error("createWireUnpack: mark each line with [data-line]");
  }

  const plain = lineEls.map((line) => line.textContent.trim()).join(" ");
  const sr = document.createElement("p");
  sr.className = "ab-wire-unpack__sr";
  sr.textContent = plain;
  root.before(sr);
  root.setAttribute("aria-hidden", "true");

  /** @type {{ el: HTMLElement; words: ReturnType<typeof createWord>[] }[]} */
  const lines = [];
  /** @type {HTMLElement[]} */
  const chars = [];
  /** @type {Map<HTMLElement, number>} */
  const wordOrder = new Map();
  /** @type {ReturnType<typeof SplitText.create>[]} */
  const splits = [];

  lineEls.forEach((lineEl) => {
    const split = SplitText.create(lineEl, {
      type: "words, chars",
      wordsClass: "ab-wire-unpack__word",
      charsClass: "ab-wire-unpack__char",
    });
    splits.push(split);
    lineEl.classList.add("is-ready");
    chars.push(...split.chars);
    const words = split.words.map(createWord);
    words
      .filter((word) => !word.isSmall)
      .forEach((word, index) => {
        word.letters.forEach((letter) => wordOrder.set(letter, index));
      });
    lines.push({ el: lineEl, words });
  });

  /** @type {gsap.core.Timeline | null} */
  let timeline = null;
  /** @type {gsap.core.Timeline[]} */
  let slides = [];
  let destroyed = false;

  const onClick = () => {
    if (destroyed || reducedMotion) return;
    play();
  };
  if (opts.replayOnClick) root.addEventListener("click", onClick);

  /**
   * Measure content letters packed vs unpacked, then slide them apart.
   * Uses x/y (not yPercent) so rise animations on small words do not fight.
   * @param {{ el: HTMLElement; words: ReturnType<typeof createWord>[] }} line
   */
  function unpack(line) {
    const letters = line.words
      .filter((word) => !word.isSmall)
      .flatMap((word) => word.letters);
    const measure = () =>
      letters.map((letter) => ({
        x: letter.getBoundingClientRect().left - gsap.getProperty(letter, "x"),
        y: letter.parentElement.getBoundingClientRect().top,
      }));
    const before = measure();
    line.el.classList.remove("is-packed");
    const after = measure();

    const slide = gsap.timeline();
    const slideBlur = opts.blurSlide > 0;
    letters.forEach((letter, i) => {
      const at = (wordOrder.get(letter) ?? 0) * opts.slideStagger;
      slide.fromTo(
        letter,
        { x: before[i].x - after[i].x, y: before[i].y - after[i].y },
        {
          x: 0,
          y: 0,
          duration: opts.slide,
          ease: "power3.inOut",
        },
        at,
      );
      if (slideBlur) {
        slide.fromTo(
          letter,
          { filter: blurFilter(opts.blurSlide) },
          {
            filter: blurFilter(0),
            duration: opts.slide,
            ease: "power2.out",
          },
          at,
        );
      }
    });
    slides.push(slide);
  }

  function reset() {
    timeline?.kill();
    timeline = null;
    slides.forEach((slide) => slide.kill());
    slides = [];
    lines.forEach((line) => line.el.classList.remove("is-packed"));
    gsap.set(chars, { clearProps: "transform,opacity,filter" });
  }

  function show() {
    reset();
    gsap.set(chars, { opacity: 1, filter: "none" });
  }

  function refresh() {
    /* Slide measures live at unpack time — nothing to precompute. */
  }

  function play() {
    if (destroyed) return;
    if (reducedMotion) {
      show();
      return;
    }

    reset();
    timeline = gsap.timeline();

    lines.forEach((line, lineIndex) => {
      const start = lineIndex * opts.line;
      const content = line.words.filter(
        (word) => !word.isSmall && word.letters.length,
      );
      const small = line.words
        .filter((word) => word.isSmall)
        .flatMap((word) => word.letters);
      const punctuation = line.words.flatMap((word) => word.punctuation);

      line.el.classList.add("is-packed");
      content.forEach((word, wordIndex) => {
        timeline.fromTo(
          word.letters,
          {
            opacity: 0,
            yPercent: 40,
            filter: blurFilter(opts.blurEnter),
          },
          {
            opacity: 1,
            yPercent: 0,
            filter: blurFilter(0),
            duration: opts.enter,
            ease: "expo.out",
            stagger: opts.letter,
          },
          start + wordIndex * opts.word,
        );
      });

      const open =
        start + Math.max(0, content.length - 1) * opts.word + opts.open;
      timeline.call(() => unpack(line), null, open);

      if (small.length) {
        timeline.fromTo(
          small,
          {
            opacity: 0,
            yPercent: 40,
            filter: blurFilter(opts.blurRise),
          },
          {
            opacity: 1,
            yPercent: 0,
            filter: blurFilter(0),
            duration: opts.land,
            ease: "power3.out",
            stagger: opts.riseStagger,
          },
          open + opts.rise,
        );
      }

      if (punctuation.length) {
        timeline.fromTo(
          punctuation,
          {
            opacity: 0,
            yPercent: -60,
            filter: blurFilter(opts.blurDrop),
          },
          {
            opacity: 1,
            yPercent: 0,
            filter: blurFilter(0),
            duration: opts.land,
            ease: "power3.out",
            stagger: opts.drop,
          },
          open + opts.rise + opts.punctuate,
        );
      }
    });
  }

  function setOptions(next = {}) {
    Object.assign(opts, next);
    applyTheme(root, opts);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    timeline?.kill();
    timeline = null;
    slides.forEach((slide) => slide.kill());
    slides = [];
    root.removeEventListener("click", onClick);
    splits.forEach((split) => split.revert());
    lines.forEach((line) => line.el.classList.remove("is-ready", "is-packed"));
    sr.remove();
    root.removeAttribute("aria-hidden");
    root.classList.remove("ab-wire-unpack");
    delete root.dataset.animatebox;
    delete root.dataset.abBrand;
  }

  if (reducedMotion) {
    show();
  } else if (opts.autoplay) {
    const start = () => play();
    if (document.fonts?.ready) document.fonts.ready.then(start);
    else start();
  } else {
    reset();
  }

  return {
    play,
    reset,
    show,
    refresh,
    setOptions,
    destroy,
  };
}

globalThis.createWireUnpack = createWireUnpack;
