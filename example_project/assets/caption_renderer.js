/**
 * Level-Locked, Word-Synchronized 2D Caption Renderer for HyperFrames
 * Guarantees:
 * - Zero tilt / zero rotation (resets canvas transform to identity)
 * - Exact pixel centering across mixed white/yellow highlighted words
 * - Automatic 2-line balanced wrapping and horizontal safe-margin clamping
 * - Deterministic uniform scale pop-in animation (no requestAnimationFrame)
 */

export const DEFAULT_CAPTION_STYLE = {
  fontFamily: '"Fredoka", "Montserrat", "Nunito", system-ui, sans-serif',
  fontWeight: 800,
  fontSize: 68,
  minFontSize: 44,
  lineHeightRatio: 1.22,
  anchorYRatio: 0.79, // ~1517px on 1920px portrait height
  maxWidthRatio: 0.84, // 84% safe width (~907px on 1080px)
  textColor: '#FFFFFF',
  highlightColor: '#FFE047',
  strokeColor: '#2A2421',
  strokeWidthRatio: 0.22, // ~15px at 68px font size
  shadowColor: 'rgba(0, 0, 0, 0.35)',
  shadowBlur: 8,
  shadowOffsetY: 5,
  popDurationSec: 0.08,
  popStartScale: 0.90,
};

/**
 * Group word-level timestamps [{ word, start, end, highlight? }]
 * into crisp non-overlapping cues of 2–4 words.
 */
export function buildCaptionCues(words, maxWordsPerCue = 4, maxCharsPerCue = 26) {
  const cues = [];
  let bucket = [];
  let charCount = 0;

  const flush = () => {
    if (!bucket.length) return;
    cues.push({
      start: bucket[0].start,
      end: bucket[bucket.length - 1].end,
      words: bucket.map((w) => ({
        text: String(w.word).trim(),
        start: w.start,
        end: w.end,
        highlight: Boolean(w.highlight),
      })),
    });
    bucket = [];
    charCount = 0;
  };

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const text = String(w.word || '').trim();
    if (!text) continue;

    const pauseGap = bucket.length > 0 ? w.start - bucket[bucket.length - 1].end : 0;
    const prevEndsSentence =
      bucket.length > 0 && /[.!?…,:;]$/.test(String(bucket[bucket.length - 1].word).trim());

    if (
      bucket.length >= maxWordsPerCue ||
      (bucket.length >= 2 && charCount + text.length + 1 > maxCharsPerCue) ||
      pauseGap > 0.35 ||
      prevEndsSentence
    ) {
      flush();
    }

    bucket.push({ ...w, word: text });
    charCount += text.length + 1;
  }
  flush();

  // Enforce strict non-overlapping cue timing
  for (let i = 0; i < cues.length - 1; i++) {
    if (cues[i].end > cues[i + 1].start) {
      cues[i].end = cues[i + 1].start;
    }
  }
  return cues;
}

function measureWordsLine(ctx, lineWords, spaceWidth) {
  let total = 0;
  const widths = [];
  for (let i = 0; i < lineWords.length; i++) {
    const w = ctx.measureText(lineWords[i].text).width;
    widths.push(w);
    total += w;
    if (i < lineWords.length - 1) total += spaceWidth;
  }
  return { total, widths };
}

function splitIntoBalancedLines(ctx, words, maxLineWidth, spaceWidth) {
  const full = measureWordsLine(ctx, words, spaceWidth);
  if (full.total <= maxLineWidth || words.length <= 1) {
    return [words];
  }

  // Try every 2-line split and choose the most visually balanced split
  let bestSplit = 1;
  let bestDiff = Infinity;
  for (let idx = 1; idx < words.length; idx++) {
    const left = measureWordsLine(ctx, words.slice(0, idx), spaceWidth).total;
    const right = measureWordsLine(ctx, words.slice(idx), spaceWidth).total;
    const overflowPenalty = Math.max(0, left - maxLineWidth) + Math.max(0, right - maxLineWidth);
    const score = Math.abs(left - right) + overflowPenalty * 10;
    if (score < bestDiff) {
      bestDiff = score;
      bestSplit = idx;
    }
  }
  return [words.slice(0, bestSplit), words.slice(bestSplit)];
}

/**
 * Call strictly as the LAST operation of renderFrame(t).
 * Always resets canvas transform to identity so camera roll/shake/zoom NEVER tilts captions.
 */
export function renderLevelLockedCaptions(ctx, cues, t, customStyle = {}) {
  const style = { ...DEFAULT_CAPTION_STYLE, ...customStyle };
  const cue = cues.find((c) => t >= c.start && t < c.end);
  if (!cue || !cue.words || cue.words.length === 0) return;

  const canvasW = ctx.canvas.width;
  const canvasH = ctx.canvas.height;
  const maxLineWidth = Math.floor(canvasW * style.maxWidthRatio);
  const anchorX = Math.round(canvasW / 2);
  const anchorY = Math.round(canvasH * style.anchorYRatio);

  // HARD RESET: completely decouple captions from scene camera transforms
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  let fontSize = style.fontSize;
  let lines = [cue.words];
  let spaceWidth = 0;

  // Measure and fit cleanly inside maxLineWidth (up to 2 lines, shrinking uniformly if needed)
  while (fontSize >= style.minFontSize) {
    ctx.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
    spaceWidth = ctx.measureText(' ').width;
    lines = splitIntoBalancedLines(ctx, cue.words, maxLineWidth, spaceWidth);
    const widest = Math.max(
      ...lines.map((ln) => measureWordsLine(ctx, ln, spaceWidth).total)
    );
    if (widest <= maxLineWidth) break;
    fontSize -= 2;
  }

  // Deterministic uniform entrance pop (pure scale, zero rotation/skew)
  const localT = Math.max(0, t - cue.start);
  let scale = 1;
  if (style.popDurationSec > 0 && localT < style.popDurationSec) {
    const p = localT / style.popDurationSec;
    const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
    scale = style.popStartScale + (1 - style.popStartScale) * eased;
  }

  ctx.translate(anchorX, anchorY);
  ctx.scale(scale, scale);

  ctx.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.miterLimit = 2;

  const lineHeight = Math.round(fontSize * style.lineHeightRatio);
  const totalBlockHeight = lineHeight * (lines.length - 1);
  const strokeWidth = Math.max(6, Math.round(fontSize * style.strokeWidthRatio));

  for (let li = 0; li < lines.length; li++) {
    const lineWords = lines[li];
    const { total, widths } = measureWordsLine(ctx, lineWords, spaceWidth);
    let cursorX = Math.round(-total / 2);
    const lineY = Math.round(-totalBlockHeight / 2 + li * lineHeight);

    for (let wi = 0; wi < lineWords.length; wi++) {
      const wordObj = lineWords[wi];
      const isSingleWordCue = cue.words.length === 1;
      let isHighlighted;
      if (isSingleWordCue) {
        // Dynamic white -> yellow transition: normal words stay crisp white,
        // emphasis words pop in white for the first 0.08s then snap dynamically to bright yellow!
        const wordAge = Math.max(0, t - wordObj.start);
        isHighlighted = Boolean(wordObj.highlight) && wordAge >= 0.08;
      } else {
        const isActiveWord = t >= wordObj.start && t < wordObj.end;
        isHighlighted = wordObj.highlight || isActiveWord;
      }
      const drawX = Math.round(cursorX);

      // 1. Thick outline + soft drop shadow
      ctx.save();
      ctx.strokeStyle = style.strokeColor;
      ctx.lineWidth = strokeWidth;
      ctx.shadowColor = style.shadowColor;
      ctx.shadowBlur = style.shadowBlur;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = style.shadowOffsetY;
      ctx.strokeText(wordObj.text, drawX, lineY);
      ctx.restore();

      // 2. Crisp fill over outline (no shadow bleed onto fill)
      ctx.fillStyle = isHighlighted ? style.highlightColor : style.textColor;
      ctx.fillText(wordObj.text, drawX, lineY);

      cursorX += widths[wi] + spaceWidth;
    }
  }

  ctx.restore();
}
