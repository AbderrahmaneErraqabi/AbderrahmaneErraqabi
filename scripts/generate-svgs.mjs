#!/usr/bin/env node
/**
 * Generates clean, refined Bento-grid SVG cards for Abderrahmane Er-Raqabi's GitHub
 * Profile README using live GitHub REST API data (Node.js 20+ built-in fetch, zero deps).
 * Aesthetic: matte dark graphite, crisp Swiss typography, restrained instrument accents.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const ASSETS_DIR = path.join(ROOT_DIR, "assets");

// Restrained matte hardware palette (no neon gradients, no harsh glows)
const STYLE = {
  bg: "#0c0c0e",
  surface: "#121215",
  surfaceRaised: "#18181c",
  line: "#242429",
  lineSoft: "#1c1c21",
  lineHi: "#323238",
  ink: "#f3f3f1",
  inkSecondary: "#d4d4d8",
  muted: "#9898a0",
  dim: "#686870",
  // Mature, muted instrument accents
  steel: "#7da8d8", // calm brushed steel-blue
  sage: "#7bc49e", // quiet instrument sage green
  brass: "#d4a86a", // understated warm brushed brass
  fontSans:
    '"Helvetica Neue", -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
  fontMono:
    '"SF Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
};

const CONFIG = {
  username: "AbderrahmaneErraqabi",
  displayName: "Abderrahmane Er-Raqabi",
  eyebrow: "Electrical Engineering · Polytechnique Montréal",
  taglineLines: [
    "Embedded systems, FPGA design, and real-time digital signal processing.",
    "Building hardware-software systems, PCBs, and automated verification tools.",
  ],
  primaryLink: {
    url: "https://abderrahmaneer-raqabi.com",
    label: "abderrahmaneer-raqabi.com",
    sublabel: "Portfolio, selected engineering work, and CV",
    cta: "Visit portfolio",
  },
  featuredRepoName: "TangDeck",
  secondaryLeftRepo: "pico-spi-analyzer",
  secondaryRightRepo: "esteban-coms-pcb",
  connectLinks: [
    {
      filename: "connect-linkedin.svg",
      title: "LinkedIn",
      subtitle: "in/abderrahmane-er-raqabi",
      accent: STYLE.steel,
      icon: "linkedin",
    },
    {
      filename: "connect-email.svg",
      title: "Email",
      subtitle: "abderrahmane.erraqabi@gmail.com",
      accent: STYLE.sage,
      icon: "email",
    },
    {
      filename: "connect-portfolio.svg",
      title: "Portfolio & CV",
      subtitle: "abderrahmaneer-raqabi.com",
      accent: STYLE.brass,
      icon: "globe",
    },
  ],
};

const SCRIPT_NOISE_LANGUAGES = new Set([
  "PowerShell",
  "Batchfile",
  "Shell",
  "Makefile",
  "CMake",
  "Tcl",
]);

function escapeXml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function estimateCharWidth(ch, isMono = false) {
  if (isMono) return 0.6;
  if ("iljtfrI1.,:;!|'\"` ".includes(ch)) return 0.33;
  if ("-()[]{}/\\".includes(ch)) return 0.38;
  if ("mwMWGOQDH@%".includes(ch)) return 0.84;
  if (ch >= "A" && ch <= "Z") return 0.67;
  if (ch >= "0" && ch <= "9") return 0.55;
  return 0.53;
}

function estimateTextWidth(text, fontSize, isBold = false, isMono = false) {
  let units = 0;
  for (const ch of String(text)) {
    units += estimateCharWidth(ch, isMono);
  }
  return units * fontSize * (isBold && !isMono ? 1.04 : 1.0);
}

function truncateLine(text, maxWidth, fontSize, isBold = false, isMono = false) {
  if (estimateTextWidth(text, fontSize, isBold, isMono) <= maxWidth) return text;
  const ellipsis = "…";
  let out = text.trimEnd();
  while (
    out.length > 0 &&
    estimateTextWidth(out + ellipsis, fontSize, isBold, isMono) > maxWidth
  ) {
    out = out.slice(0, -1).trimEnd();
  }
  return out + ellipsis;
}

function protectPairedTokens(text) {
  return String(text ?? "")
    .replace(/\b(Nano)\s+(20K)\b/gi, "$1\u00A0$2")
    .replace(/\b(\d+)\s+(MHz|kHz|GHz|MiB|KiB|MB|KB|GB|bit)\b/gi, "$1\u00A0$2")
    .replace(/\b(24-bit)\s+(I2S)\b/gi, "$1\u00A0$2")
    .replace(/\b(256-pt)\s+(HW)\s+(FFT)\b/gi, "$1\u00A0$2\u00A0$3")
    .replace(/\b(Pico)\s+(2)\b/gi, "$1\u00A0$2")
    .replace(/\b(ESP32)\s+(WROVER)\b/gi, "$1\u00A0$2")
    .replace(/\b(900)\s+(MHz)\b/gi, "$1\u00A0$2");
}

function wrapText(text, maxWidth, fontSize, maxLines, isBold = false) {
  const words = protectPairedTokens(text)
    .replace(/[ \t\r\n]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

  if (words.length === 0) return [];

  const lines = [];
  let current = "";

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (estimateTextWidth(candidate, fontSize, isBold) <= maxWidth) {
      current = candidate;
    } else if (!current) {
      lines.push(truncateLine(word, maxWidth, fontSize, isBold));
      if (lines.length === maxLines) return lines;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        const remaining = words.slice(i).join(" ");
        lines.push(truncateLine(remaining, maxWidth, fontSize, isBold));
        return lines;
      }
      current = word;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function pluralize(count, singular, plural = `${singular}s`) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;
}

async function githubFetch(url) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "AbderrahmaneErraqabi-Profile-Generator",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`GitHub API ${res.status} for ${url}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

function selectTopLanguages(languagesObj, fallbackLanguages, count = 4) {
  const entries = Object.entries(languagesObj || {}).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) {
    return fallbackLanguages.slice(0, count);
  }
  const primary = entries.filter(([lang]) => !SCRIPT_NOISE_LANGUAGES.has(lang));
  return (primary.length >= count ? primary : entries)
    .slice(0, count)
    .map(([lang]) => lang);
}

/**
 * Quiet, understated pill tags with soft matte fill and whisper-thin borders.
 */
function renderQuietPills(labels, startX, y, maxRightX, primaryAccent = null) {
  const fontSize = 11.5;
  const height = 25;
  const gap = 7;
  let cursorX = startX;
  const parts = [];

  labels.forEach((label, idx) => {
    const w = Math.ceil(estimateTextWidth(label, fontSize, false, false) + 20);
    if (cursorX + w > maxRightX) return;
    const isAccent = Boolean(primaryAccent) && idx === 0;
    const fill = isAccent ? primaryAccent : STYLE.surfaceRaised;
    const fillOpacity = isAccent ? "0.10" : "1";
    const stroke = isAccent ? primaryAccent : STYLE.line;
    const strokeOpacity = isAccent ? "0.38" : "1";
    const textColor = isAccent ? primaryAccent : STYLE.inkSecondary;

    parts.push(
      `  <rect x="${cursorX}" y="${y}" width="${w}" height="${height}" rx="6" fill="${fill}" fill-opacity="${fillOpacity}" stroke="${stroke}" stroke-opacity="${strokeOpacity}" stroke-width="1"/>`
    );
    parts.push(
      `  <text x="${(cursorX + w / 2).toFixed(1)}" y="${(y + 16.5).toFixed(1)}" text-anchor="middle" font-family='${STYLE.fontSans}' font-size="${fontSize}" font-weight="500" fill="${textColor}">${escapeXml(label)}</text>`
    );
    cursorX += w + gap;
  });
  return parts.join("\n");
}

function buildSquareWavePath(startX, yHigh, yLow, bits, bitWidth) {
  let d = `M ${startX} ${bits[0] ? yHigh : yLow}`;
  for (let i = 0; i < bits.length; i++) {
    const x1 = startX + (i + 1) * bitWidth;
    const currY = bits[i] ? yHigh : yLow;
    d += ` H ${x1.toFixed(1)}`;
    if (i < bits.length - 1 && bits[i + 1] !== bits[i]) {
      const nextY = bits[i + 1] ? yHigh : yLow;
      d += ` V ${nextY}`;
    }
  }
  return d;
}

function renderHeroSvg() {
  const width = 880;
  const height = 216;

  // Quiet, fine architectural oscilloscope lines on the right — no loud labels or glowing blobs
  const clkBits = [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1];
  const datBits = [0,0,1,1,0,1,0,0,1,1,1,0,1,0,0,1,0,1,1,0,0,1,1,0];
  const spiBits = [0,1,1,1,0,0,1,1,0,1,1,1,1,0,0,1,0,0,1,1,1,0,1,0];

  const clkPath = buildSquareWavePath(608, 86, 102, clkBits, 9.8);
  const datPath = buildSquareWavePath(608, 122, 140, datBits, 9.8);
  const spiPath = buildSquareWavePath(608, 160, 176, spiBits, 9.8);

  const gridLines = [];
  for (let x = 608; x <= 844; x += 29.5) {
    gridLines.push(
      `    <line x1="${x.toFixed(1)}" y1="74" x2="${x.toFixed(1)}" y2="184" stroke="${STYLE.line}" stroke-opacity="0.45" stroke-width="0.9"/>`
    );
  }

  const taglineTspans = CONFIG.taglineLines
    .map(
      (line, idx) =>
        `    <tspan x="38" dy="${idx === 0 ? 0 : 24}">${escapeXml(line)}</tspan>`
    )
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(CONFIG.displayName)} — ${escapeXml(CONFIG.eyebrow)}">
  <defs>
    <clipPath id="heroClip">
      <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="11"/>
    </clipPath>
    <linearGradient id="heroBg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#151519"/>
      <stop offset="100%" stop-color="#101013"/>
    </linearGradient>
  </defs>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="12" fill="url(#heroBg)" stroke="${STYLE.line}" stroke-width="1"/>
  <g clip-path="url(#heroClip)">
    <!-- Subtle precision signal lines -->
${gridLines.join("\n")}
    <path d="${clkPath}" fill="none" stroke="${STYLE.sage}" stroke-opacity="0.45" stroke-width="1.25" stroke-linejoin="miter"/>
    <path d="${datPath}" fill="none" stroke="${STYLE.steel}" stroke-opacity="0.52" stroke-width="1.25" stroke-linejoin="miter"/>
    <path d="${spiPath}" fill="none" stroke="${STYLE.brass}" stroke-opacity="0.38" stroke-width="1.25" stroke-linejoin="miter"/>
  </g>
  <!-- Refined header bar -->
  <circle cx="42" cy="40" r="2.8" fill="${STYLE.sage}"/>
  <text x="54" y="44" font-family='${STYLE.fontSans}' font-size="12.5" font-weight="500" fill="${STYLE.muted}" letter-spacing="0.15">${escapeXml(CONFIG.eyebrow)}</text>
  <!-- Understated personal mark -->
  <text x="842" y="44" text-anchor="end" font-family='${STYLE.fontMono}' font-size="13" font-weight="500">
    <tspan fill="${STYLE.steel}">&lt;</tspan><tspan fill="${STYLE.ink}">abderrahmane</tspan><tspan fill="${STYLE.dim}">/&gt;</tspan>
  </text>
  <!-- Display Name -->
  <text x="38" y="102" font-family='${STYLE.fontSans}' font-size="35" font-weight="600" fill="${STYLE.ink}" letter-spacing="-0.85">${escapeXml(CONFIG.displayName)}</text>
  <!-- Clean 2-line summary -->
  <text x="38" y="138" font-family='${STYLE.fontSans}' font-size="14.8" font-weight="400" fill="${STYLE.muted}">
${taglineTspans}
  </text>
  <!-- Quiet location line -->
  <text x="38" y="190" font-family='${STYLE.fontSans}' font-size="12" font-weight="400" fill="${STYLE.dim}">Montreal, QC  ·  Hardware, Firmware &amp; Signal Processing</text>
</svg>
`;
}

function renderLinkBarSvg() {
  const width = 880;
  const height = 64;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(CONFIG.primaryLink.label)} — ${escapeXml(CONFIG.primaryLink.sublabel)}">
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="11" fill="${STYLE.surface}" stroke="${STYLE.line}" stroke-width="1"/>
  <rect x="18" y="14" width="36" height="36" rx="8" fill="${STYLE.surfaceRaised}" stroke="${STYLE.line}" stroke-width="1"/>
  <g transform="translate(24, 20)" fill="none" stroke="${STYLE.steel}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="8.5"/>
    <path d="M4 9.2h16M4 14.8h16"/>
    <path d="M12 3.5a13 13 0 0 1 0 17a13 13 0 0 1 0-17z"/>
  </g>
  <text x="68" y="29.5" font-family='${STYLE.fontSans}' font-size="14.5" font-weight="600" fill="${STYLE.ink}" letter-spacing="-0.15">${escapeXml(CONFIG.primaryLink.label)}</text>
  <text x="68" y="47" font-family='${STYLE.fontSans}' font-size="12.5" font-weight="400" fill="${STYLE.muted}">${escapeXml(CONFIG.primaryLink.sublabel)}</text>
  <text x="846" y="36.5" text-anchor="end" font-family='${STYLE.fontSans}' font-size="13" font-weight="500" fill="${STYLE.steel}">${escapeXml(CONFIG.primaryLink.cta)} ↗</text>
</svg>
`;
}

/**
 * Refined matte-black TangDeck dual-deck hardware DJ console vector illustration
 * using brushed steel-blue (Deck A), warm brass (Deck B), and muted sage (VU/FFT/status).
 */
function renderTangDeckConsoleArt() {
  const deckAWave = [];
  const deckBWave = [];
  for (let i = 0; i < 34; i++) {
    const hA = 3 + Math.round(13 * Math.abs(Math.sin(i * 0.62 + 0.3) * Math.cos(i * 0.25)));
    const hB = 3 + Math.round(12 * Math.abs(Math.cos(i * 0.55 + 0.8) * Math.sin(i * 0.31 + 0.6)));
    deckAWave.push(
      `      <rect x="${(44 + i * 3.1).toFixed(1)}" y="${(78 - hA / 2).toFixed(1)}" width="1.6" height="${hA}" rx="0.8" fill="${i < 13 ? STYLE.steel : STYLE.dim}" fill-opacity="${i < 13 ? "0.9" : "0.52"}"/>`
    );
    deckBWave.push(
      `      <rect x="${(286 + i * 3.1).toFixed(1)}" y="${(78 - hB / 2).toFixed(1)}" width="1.6" height="${hB}" rx="0.8" fill="${i < 18 ? STYLE.brass : STYLE.dim}" fill-opacity="${i < 18 ? "0.88" : "0.52"}"/>`
    );
  }

  const fftBars = [];
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const h = Math.max(
      3,
      Math.min(
        18,
        Math.round(
          4 +
            13 * Math.exp(-Math.pow((t - 0.14) / 0.18, 2)) +
            9 * Math.exp(-Math.pow((t - 0.68) / 0.2, 2)) +
            3 * Math.abs(Math.sin(i * 1.4))
        )
      )
    );
    const barColor = i < 9 ? STYLE.sage : STYLE.steel;
    fftBars.push(
      `      <rect x="${(163 + i * 5.6).toFixed(1)}" y="${88 - h}" width="3.5" height="${h}" rx="1" fill="${barColor}" fill-opacity="${h > 11 ? "0.85" : "0.62"}"/>`
    );
  }

  const vuSegments = [];
  for (let i = 0; i < 7; i++) {
    const y = 188 - i * 5.2;
    const litL = i < 5;
    const litR = i < 6;
    const color = i >= 5 ? STYLE.brass : STYLE.sage;
    vuSegments.push(
      `      <rect x="210" y="${y.toFixed(1)}" width="5" height="3.1" rx="0.8" fill="${litL ? color : STYLE.line}" fill-opacity="${litL ? "0.88" : "0.8"}"/>`
    );
    vuSegments.push(
      `      <rect x="219" y="${y.toFixed(1)}" width="5" height="3.1" rx="0.8" fill="${litR ? color : STYLE.line}" fill-opacity="${litR ? "0.88" : "0.8"}"/>`
    );
  }

  const knobs = [];
  for (const cx of [193, 241]) {
    for (const cy of [122, 144, 166, 188]) {
      knobs.push(
        `      <circle cx="${cx}" cy="${cy}" r="6.4" fill="#17171b" stroke="#303036" stroke-width="1"/>`
      );
      knobs.push(
        `      <line x1="${cx}" y1="${cy}" x2="${cx + (cy === 166 ? -3.4 : 3.1)}" y2="${cy - 3.6}" stroke="${STYLE.inkSecondary}" stroke-width="1.15" stroke-linecap="round"/>`
      );
    }
  }

  const pads = [];
  for (let i = 0; i < 4; i++) {
    const xA = 46 + i * 31;
    const xB = 272 + i * 31;
    const activeA = i === 1;
    const activeB = i === 0;
    pads.push(
      `      <rect x="${xA}" y="232" width="26" height="15.5" rx="3" fill="${activeA ? STYLE.steel : "#17171b"}" fill-opacity="${activeA ? "0.14" : "1"}" stroke="${activeA ? STYLE.steel : STYLE.lineHi}" stroke-opacity="${activeA ? "0.62" : "0.85"}" stroke-width="0.9"/>`
    );
    pads.push(
      `      <rect x="${xB}" y="232" width="26" height="15.5" rx="3" fill="${activeB ? STYLE.brass : "#17171b"}" fill-opacity="${activeB ? "0.14" : "1"}" stroke="${activeB ? STYLE.brass : STYLE.lineHi}" stroke-opacity="${activeB ? "0.62" : "0.85"}" stroke-width="0.9"/>`
    );
  }

  return `  <!-- TangDeck Dual-Deck Hardware DJ Console -->
  <g>
    <rect x="24" y="24" width="386" height="244" rx="10" fill="#0b0b0e" stroke="${STYLE.lineHi}" stroke-width="1"/>
    <!-- Top console status bar -->
    <rect x="25" y="25" width="384" height="22" rx="9" fill="#131317"/>
    <line x1="25" y1="47" x2="409" y2="47" stroke="${STYLE.line}" stroke-width="0.85"/>
    <text x="38" y="39.2" font-family='${STYLE.fontMono}' font-size="8.2" font-weight="600" fill="${STYLE.ink}" letter-spacing="1.2">TANGDECK</text>
    <circle cx="98" cy="36.2" r="2" fill="${STYLE.sage}"/>
    <text x="105" y="39.2" font-family='${STYLE.fontMono}' font-size="7.4" fill="${STYLE.muted}">72 MHz · I2S</text>
    <text x="396" y="39.2" text-anchor="end" font-family='${STYLE.fontMono}' font-size="7.4" font-weight="500" fill="${STYLE.sage}">0-LSB verified</text>

    <!-- Top Display Strip: Deck A Waveform | Center 256-pt FFT | Deck B Waveform -->
    <rect x="38" y="54" width="114" height="38" rx="4" fill="#070709" stroke="${STYLE.line}" stroke-width="0.85"/>
    <text x="43" y="62.2" font-family='${STYLE.fontMono}' font-size="6.4" fill="${STYLE.steel}" fill-opacity="0.88">DECK A · 125 BPM</text>
${deckAWave.join("\n")}
    <line x1="84" y1="67" x2="84" y2="90" stroke="${STYLE.ink}" stroke-width="0.95" stroke-opacity="0.85"/>

    <rect x="157" y="54" width="120" height="38" rx="4" fill="#070709" stroke="${STYLE.line}" stroke-width="0.85"/>
    <text x="163" y="62.2" font-family='${STYLE.fontMono}' font-size="6.4" fill="${STYLE.dim}">256-PT HW FFT</text>
${fftBars.join("\n")}

    <rect x="282" y="54" width="114" height="38" rx="4" fill="#070709" stroke="${STYLE.line}" stroke-width="0.85"/>
    <text x="287" y="62.2" font-family='${STYLE.fontMono}' font-size="6.4" fill="${STYLE.brass}" fill-opacity="0.9">DECK B · 128 BPM</text>
${deckBWave.join("\n")}
    <line x1="341" y1="67" x2="341" y2="90" stroke="${STYLE.ink}" stroke-width="0.95" stroke-opacity="0.85"/>

    <!-- Left & Right Pitch Sliders -->
    <line x1="42" y1="120" x2="42" y2="206" stroke="${STYLE.lineHi}" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="36" y="156" width="12" height="6.5" rx="1.5" fill="${STYLE.inkSecondary}"/>
    <line x1="392" y1="120" x2="392" y2="206" stroke="${STYLE.lineHi}" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="386" y="168" width="12" height="6.5" rx="1.5" fill="${STYLE.inkSecondary}"/>

    <!-- Deck A Jog Wheel -->
    <circle cx="114" cy="162" r="52" fill="url(#jogPlatter)" stroke="${STYLE.steel}" stroke-opacity="0.38" stroke-width="1.2"/>
    <circle cx="114" cy="162" r="45" fill="none" stroke="${STYLE.steel}" stroke-opacity="0.18" stroke-width="0.9"/>
    <circle cx="114" cy="162" r="34" fill="none" stroke="#ffffff" stroke-opacity="0.07" stroke-width="0.9"/>
    <circle cx="114" cy="162" r="19" fill="#0b0b0e" stroke="${STYLE.lineHi}" stroke-width="0.95"/>
    <line x1="145" y1="131" x2="152" y2="124" stroke="${STYLE.steel}" stroke-width="2" stroke-linecap="round"/>
    <text x="114" y="166" text-anchor="middle" font-family='${STYLE.fontSans}' font-size="11.5" font-weight="600" fill="${STYLE.ink}">A</text>

    <!-- Deck B Jog Wheel -->
    <circle cx="320" cy="162" r="52" fill="url(#jogPlatter)" stroke="${STYLE.brass}" stroke-opacity="0.38" stroke-width="1.2"/>
    <circle cx="320" cy="162" r="45" fill="none" stroke="${STYLE.brass}" stroke-opacity="0.18" stroke-width="0.9"/>
    <circle cx="320" cy="162" r="34" fill="none" stroke="#ffffff" stroke-opacity="0.07" stroke-width="0.9"/>
    <circle cx="320" cy="162" r="19" fill="#0b0b0e" stroke="${STYLE.lineHi}" stroke-width="0.95"/>
    <line x1="354" y1="168" x2="363" y2="170" stroke="${STYLE.brass}" stroke-width="2" stroke-linecap="round"/>
    <text x="320" y="166" text-anchor="middle" font-family='${STYLE.fontSans}' font-size="11.5" font-weight="600" fill="${STYLE.ink}">B</text>

    <!-- Center 2-Channel Mixer Strip -->
    <rect x="177" y="102" width="80" height="154" rx="6" fill="#0f0f13" stroke="${STYLE.line}" stroke-width="0.85"/>
    <text x="217" y="112" text-anchor="middle" font-family='${STYLE.fontMono}' font-size="6.4" fill="${STYLE.dim}">MIXER · EQ</text>
${knobs.join("\n")}
    <rect x="206" y="148" width="22" height="47" rx="3" fill="#070709" stroke="${STYLE.line}" stroke-width="0.8"/>
${vuSegments.join("\n")}
    <!-- Channel Faders & Crossfader -->
    <line x1="196" y1="205" x2="196" y2="233" stroke="${STYLE.lineHi}" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="190" y="213" width="12" height="5.2" rx="1.2" fill="${STYLE.ink}"/>
    <line x1="238" y1="205" x2="238" y2="233" stroke="${STYLE.lineHi}" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="232" y="218" width="12" height="5.2" rx="1.2" fill="${STYLE.ink}"/>
    <line x1="194" y1="246" x2="240" y2="246" stroke="${STYLE.lineHi}" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="213" y="241" width="8" height="9.5" rx="1.5" fill="${STYLE.ink}"/>

    <!-- Cue / Loop Pads -->
${pads.join("\n")}
  </g>`;
}

function renderFeaturedProjectSvg(repo, languages) {
  const width = 880;
  const height = 292;
  const description =
    repo?.description ||
    "FPGA real-time dual-deck digital DJ & audio DSP system on Sipeed Tang Nano 20K (72 MHz, 8 MiB SDRAM, 24-bit I2S, 256-pt HW FFT, 0-LSB verified)";
  const stars = repo?.stargazers_count ?? 0;

  const descLines = wrapText(description, 404, 14.2, 4, false);
  const descTspans = descLines
    .map(
      (line, idx) =>
        `    <tspan x="438" dy="${idx === 0 ? 0 : 22.5}">${escapeXml(line)}</tspan>`
    )
    .join("\n");

  const pillsSvg = renderQuietPills(languages.slice(0, 4), 438, 196, 856, STYLE.steel);
  const starText = pluralize(stars, "star");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Featured project: ${escapeXml(repo?.name || CONFIG.featuredRepoName)}">
  <defs>
    <radialGradient id="jogPlatter" cx="35%" cy="30%" r="72%">
      <stop offset="0%" stop-color="#25252c"/>
      <stop offset="55%" stop-color="#141418"/>
      <stop offset="100%" stop-color="#09090c"/>
    </radialGradient>
  </defs>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="12" fill="${STYLE.surface}" stroke="${STYLE.line}" stroke-width="1"/>

${renderTangDeckConsoleArt()}

  <!-- Right Project Details Column -->
  <text x="438" y="48" font-family='${STYLE.fontSans}' font-size="12" font-weight="500" fill="${STYLE.steel}">Featured project · 2026</text>
  <text x="438" y="86" font-family='${STYLE.fontSans}' font-size="29" font-weight="600" fill="${STYLE.ink}" letter-spacing="-0.65">${escapeXml(repo?.name || CONFIG.featuredRepoName)}</text>
  <text x="438" y="118" font-family='${STYLE.fontSans}' font-size="14.2" font-weight="400" fill="${STYLE.muted}">
${descTspans}
  </text>

  <!-- Live GitHub Language Tags -->
${pillsSvg}

  <!-- Bottom CTA & Live Star Count -->
  <line x1="438" y1="238" x2="848" y2="238" stroke="${STYLE.lineSoft}" stroke-width="1"/>
  <text x="438" y="262" font-family='${STYLE.fontSans}' font-size="13.5" font-weight="500" fill="${STYLE.steel}">View repository ↗</text>
  <g transform="translate(774, 249.5)">
    <path d="M7.5 1.2l1.85 3.76 4.15.6-3 2.93.71 4.13L7.5 10.67 3.79 12.62l.71-4.13-3-2.93 4.15-.6L7.5 1.2z" fill="none" stroke="${STYLE.brass}" stroke-width="1.45" stroke-linejoin="round"/>
    <text x="20" y="11.5" font-family='${STYLE.fontSans}' font-size="12.5" font-weight="400" fill="${STYLE.muted}">${escapeXml(starText)}</text>
  </g>
</svg>
`;
}

function renderSecondaryLeftSvg(repo, languages) {
  const width = 432;
  const height = 244;

  const title = repo?.name || "pico-spi-analyzer";
  const subtitle =
    repo?.description ||
    "SPI test and capture bench for Pico 2 and ESP32 WROVER";

  const titleText = truncateLine(title, 338, 21, true);
  const subLines = wrapText(subtitle, 376, 13.8, 2, false);
  const subTspans = subLines
    .map(
      (line, idx) =>
        `    <tspan x="28" dy="${idx === 0 ? 0 : 21}">${escapeXml(line)}</tspan>`
    )
    .join("\n");

  const pillsSvg = renderQuietPills(languages.slice(0, 3), 28, 122, 404, STYLE.steel);

  const sck = buildSquareWavePath(72, 170, 180, [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0,1], 13.5);
  const mosi = buildSquareWavePath(72, 190, 200, [0,0,1,1,0,1,0,0,1,0,1,1,1,0,1,0,0,1,1,0,1,0,0,0], 13.5);
  const miso = buildSquareWavePath(72, 210, 220, [1,0,0,1,1,0,1,1,0,1,0,0,1,1,0,1,1,0,0,1,0,1,1,0], 13.5);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="12" fill="${STYLE.surface}" stroke="${STYLE.line}" stroke-width="1"/>
  <text x="28" y="38" font-family='${STYLE.fontSans}' font-size="12" font-weight="500">
    <tspan fill="${STYLE.muted}">RP2350 &amp; ESP32</tspan><tspan fill="${STYLE.dim}"> · </tspan><tspan fill="${STYLE.sage}">36/36 verified</tspan>
  </text>
  <text x="404" y="38" text-anchor="end" font-family='${STYLE.fontSans}' font-size="13.5" fill="${STYLE.muted}">↗</text>

  <text x="28" y="69" font-family='${STYLE.fontSans}' font-size="21" font-weight="600" fill="${STYLE.ink}" letter-spacing="-0.4">${escapeXml(titleText)}</text>
  <text x="28" y="95" font-family='${STYLE.fontSans}' font-size="13.8" font-weight="400" fill="${STYLE.muted}">
${subTspans}
  </text>

${pillsSvg}

  <!-- Clean 3-channel SPI Logic Analyzer capture -->
  <rect x="24" y="158" width="384" height="72" rx="8" fill="${STYLE.bg}" stroke="${STYLE.lineSoft}" stroke-width="1"/>
  <text x="34" y="178" font-family='${STYLE.fontMono}' font-size="8.8" fill="${STYLE.steel}">SCK</text>
  <path d="${sck}" fill="none" stroke="${STYLE.steel}" stroke-opacity="0.75" stroke-width="1.35"/>
  <text x="34" y="198" font-family='${STYLE.fontMono}' font-size="8.8" fill="${STYLE.brass}">MOSI</text>
  <path d="${mosi}" fill="none" stroke="${STYLE.brass}" stroke-opacity="0.72" stroke-width="1.35"/>
  <text x="34" y="218" font-family='${STYLE.fontMono}' font-size="8.8" fill="${STYLE.sage}">MISO</text>
  <path d="${miso}" fill="none" stroke="${STYLE.sage}" stroke-opacity="0.72" stroke-width="1.35"/>
</svg>
`;
}

function renderSecondaryRightSvg(repo, languages) {
  const width = 432;
  const height = 244;

  const title = repo?.name || "esteban-coms-pcb";
  const subtitle =
    repo?.description ||
    "Esteban solar car communications PCB | XBee 900 MHz radio and LTE interfaces";

  const titleText = truncateLine(title, 338, 21, true);
  const subLines = wrapText(subtitle, 376, 13.8, 2, false);
  const subTspans = subLines
    .map(
      (line, idx) =>
        `    <tspan x="28" dy="${idx === 0 ? 0 : 21}">${escapeXml(line)}</tspan>`
    )
    .join("\n");

  const pillsSvg = renderQuietPills(languages.slice(0, 3), 28, 122, 404, STYLE.sage);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="12" fill="${STYLE.surface}" stroke="${STYLE.line}" stroke-width="1"/>
  <text x="28" y="38" font-family='${STYLE.fontSans}' font-size="12" font-weight="500" fill="${STYLE.muted}">Project Esteban · PCB &amp; RF</text>
  <text x="404" y="38" text-anchor="end" font-family='${STYLE.fontSans}' font-size="13.5" fill="${STYLE.muted}">↗</text>

  <text x="28" y="69" font-family='${STYLE.fontSans}' font-size="21" font-weight="600" fill="${STYLE.ink}" letter-spacing="-0.4">${escapeXml(titleText)}</text>
  <text x="28" y="95" font-family='${STYLE.fontSans}' font-size="13.8" font-weight="400" fill="${STYLE.muted}">
${subTspans}
  </text>

${pillsSvg}

  <!-- Clean PCB MCU + RF/LTE trace routing schematic -->
  <rect x="24" y="158" width="384" height="72" rx="8" fill="${STYLE.bg}" stroke="${STYLE.lineSoft}" stroke-width="1"/>
  <!-- Left XBee 900 MHz RF traces -->
  <path d="M 64 180 H 134 L 146 188 H 184" fill="none" stroke="${STYLE.sage}" stroke-opacity="0.72" stroke-width="1.3"/>
  <path d="M 64 196 H 184" fill="none" stroke="${STYLE.sage}" stroke-opacity="0.48" stroke-width="1.3"/>
  <path d="M 64 212 H 134 L 146 204 H 184" fill="none" stroke="${STYLE.sage}" stroke-opacity="0.34" stroke-width="1.3"/>
  <circle cx="60" cy="180" r="2.8" fill="${STYLE.bg}" stroke="${STYLE.brass}" stroke-width="1.25"/>
  <circle cx="60" cy="196" r="2.8" fill="${STYLE.bg}" stroke="${STYLE.brass}" stroke-opacity="0.8" stroke-width="1.25"/>
  <circle cx="60" cy="212" r="2.8" fill="${STYLE.bg}" stroke="${STYLE.brass}" stroke-opacity="0.65" stroke-width="1.25"/>
  <text x="72" y="172" font-family='${STYLE.fontMono}' font-size="7.8" fill="${STYLE.muted}">XBee 900 MHz</text>

  <!-- Center STM32 QFP IC package -->
  <rect x="184" y="176" width="64" height="40" rx="5" fill="#16161a" stroke="${STYLE.lineHi}" stroke-width="1.15"/>
  <rect x="191" y="182" width="50" height="28" rx="3" fill="#0d0d10" stroke="${STYLE.line}" stroke-width="0.9"/>
  <text x="216" y="199.5" text-anchor="middle" font-family='${STYLE.fontMono}' font-size="9.5" font-weight="600" fill="${STYLE.ink}">STM32</text>

  <!-- Right Cellular LTE traces -->
  <path d="M 248 188 H 286 L 298 180 H 368" fill="none" stroke="${STYLE.steel}" stroke-opacity="0.72" stroke-width="1.3"/>
  <path d="M 248 196 H 368" fill="none" stroke="${STYLE.steel}" stroke-opacity="0.48" stroke-width="1.3"/>
  <path d="M 248 204 H 286 L 298 212 H 368" fill="none" stroke="${STYLE.steel}" stroke-opacity="0.34" stroke-width="1.3"/>
  <circle cx="372" cy="180" r="2.8" fill="${STYLE.bg}" stroke="${STYLE.brass}" stroke-width="1.25"/>
  <circle cx="372" cy="196" r="2.8" fill="${STYLE.bg}" stroke="${STYLE.brass}" stroke-opacity="0.8" stroke-width="1.25"/>
  <circle cx="372" cy="212" r="2.8" fill="${STYLE.bg}" stroke="${STYLE.brass}" stroke-opacity="0.65" stroke-width="1.25"/>
  <text x="360" y="172" text-anchor="end" font-family='${STYLE.fontMono}' font-size="7.8" fill="${STYLE.muted}">XBee 3 LTE</text>
</svg>
`;
}

/**
 * Clean Swiss Hardware Datasheet layout for Technical Stack (directly from cv_anglais.pdf)
 * Replaces cluttered pill-grids with an airy, refined, human-designed specification table.
 */
function renderTechStackSvg() {
  const width = 880;
  const height = 274;

  const specs = [
    {
      category: "Languages",
      accent: STYLE.steel,
      items: ["C / C++", "Python", "SystemVerilog", "Rust", "MATLAB"],
    },
    {
      category: "Embedded Systems",
      accent: STYLE.sage,
      items: ["ESP32 / ESP32-S3", "Raspberry Pi Pico 2 (RP2350)", "STM32", "FreeRTOS", "DMA", "PIO"],
    },
    {
      category: "FPGA & DSP",
      accent: STYLE.steel,
      items: ["RTL Design", "Fixed-Point", "Pipelining", "CDC", "Digital Filtering", "FFT", "Static Timing"],
    },
    {
      category: "Interfaces & RF",
      accent: STYLE.brass,
      items: ["SPI", "I2C", "I2S", "UART", "CAN", "Wi-Fi / BLE", "NFC / RFID", "LTE", "LoRa / Sub-GHz"],
    },
    {
      category: "Tools & EDA",
      accent: STYLE.sage,
      items: ["KiCad", "LTspice", "Gowin EDA", "Verilator", "MATLAB / Simulink", "RapidHarness", "Git"],
    },
    {
      category: "Design & Validation",
      accent: STYLE.brass,
      items: ["PCB Design", "Analog Electronics", "Instrumentation", "Automated & HIL Verification"],
    },
  ];

  const rowHeight = 41;
  const startY = 14;
  const rowsSvg = specs
    .map((row, idx) => {
      const yTop = startY + idx * rowHeight;
      const textY = yTop + 26;
      const divider =
        idx < specs.length - 1
          ? `  <line x1="32" y1="${yTop + rowHeight}" x2="848" y2="${yTop + rowHeight}" stroke="${STYLE.lineSoft}" stroke-width="1"/>`
          : "";

      const itemTspans = row.items
        .map((item, i) => {
          const sep =
            i < row.items.length - 1
              ? `<tspan fill="${STYLE.dim}">  ·  </tspan>`
              : "";
          return `<tspan fill="${STYLE.inkSecondary}">${escapeXml(item)}</tspan>${sep}`;
        })
        .join("");

      return `  <circle cx="38" cy="${textY - 4.5}" r="2.6" fill="${row.accent}"/>
  <text x="52" y="${textY}" font-family='${STYLE.fontSans}' font-size="13.2" font-weight="500" fill="${STYLE.muted}">${escapeXml(row.category)}</text>
  <text x="226" y="${textY}" font-family='${STYLE.fontSans}' font-size="13.5" font-weight="400">${itemTspans}</text>
${divider}`;
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Technical Stack — Languages, Embedded Systems, FPGA and DSP, Interfaces, Tools, and Design Validation">
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="12" fill="${STYLE.surface}" stroke="${STYLE.line}" stroke-width="1"/>
${rowsSvg}
</svg>
`;
}

function renderConnectCardSvg({ title, subtitle, accent, icon }) {
  const width = 284;
  const height = 68;

  let iconSvg = "";
  if (icon === "linkedin") {
    iconSvg = `<g fill="none" stroke="${accent}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="3" width="16" height="16" rx="3"/>
      <path d="M7.5 9.5v5.5M7.5 7v.1M11 15v-3.2a2 2 0 0 1 4 0V15M11 10.5v4.5"/>
    </g>`;
  } else if (icon === "email") {
    iconSvg = `<g fill="none" stroke="${accent}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
      <rect x="2.5" y="4.5" width="17" height="13" rx="2.5"/>
      <path d="M3.5 6l7.5 5.8L18.5 6"/>
    </g>`;
  } else {
    iconSvg = `<g fill="none" stroke="${accent}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="11" cy="11" r="8"/>
      <path d="M3.5 8.5h15M3.5 13.5h15"/>
      <path d="M11 3a12 12 0 0 1 0 16a12 12 0 0 1 0-16z"/>
    </g>`;
  }

  const subFontSize = subtitle.length > 26 ? 10.6 : 11.5;
  const safeSub = truncateLine(subtitle, 204, subFontSize, false, false);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)} — ${escapeXml(subtitle)}">
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="11" fill="${STYLE.surface}" stroke="${STYLE.line}" stroke-width="1"/>
  <rect x="14" y="15" width="38" height="38" rx="8" fill="${STYLE.surfaceRaised}" stroke="${STYLE.line}" stroke-width="1"/>
  <g transform="translate(22, 23)">
    ${iconSvg}
  </g>
  <text x="64" y="30.5" font-family='${STYLE.fontSans}' font-size="14" font-weight="600" fill="${STYLE.ink}">${escapeXml(title)}</text>
  <text x="64" y="48.5" font-family='${STYLE.fontSans}' font-size="${subFontSize}" font-weight="400" fill="${STYLE.muted}">${escapeXml(safeSub)}</text>
  <text x="268" y="31" text-anchor="end" font-family='${STYLE.fontSans}' font-size="13" fill="${STYLE.dim}">↗</text>
</svg>
`;
}

async function fetchRepoLanguages(repo, fallback, count) {
  if (!repo?.languages_url) return fallback.slice(0, count);
  try {
    const langData = await githubFetch(repo.languages_url);
    return selectTopLanguages(langData, fallback, count);
  } catch (err) {
    console.warn(`Warning: failed to fetch languages for ${repo.name}: ${err.message}`);
    return fallback.slice(0, count);
  }
}

async function main() {
  const reposUrl = `https://api.github.com/users/${CONFIG.username}/repos?per_page=100&sort=updated`;
  console.log(`Fetching repositories from ${reposUrl}...`);
  const repos = await githubFetch(reposUrl);

  const byName = (name) =>
    repos.find((r) => r.name.toLowerCase() === name.toLowerCase());

  const featuredRepo = byName(CONFIG.featuredRepoName) || repos[0];
  const secondaryLeft = byName(CONFIG.secondaryLeftRepo);
  const secondaryRight = byName(CONFIG.secondaryRightRepo);

  const [featuredLanguages, leftLanguages, rightLanguages] = await Promise.all([
    fetchRepoLanguages(featuredRepo, ["SystemVerilog", "Python", "C++", "JavaScript"], 4),
    fetchRepoLanguages(secondaryLeft, ["Python", "C", "C++"], 3),
    fetchRepoLanguages(secondaryRight, ["KiCad", "STM32", "RF / LTE"], 3),
  ]);

  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  const outputs = {
    "hero.svg": renderHeroSvg(),
    "link-bar.svg": renderLinkBarSvg(),
    "featured-project.svg": renderFeaturedProjectSvg(featuredRepo, featuredLanguages),
    "secondary-left.svg": renderSecondaryLeftSvg(secondaryLeft, leftLanguages),
    "secondary-right.svg": renderSecondaryRightSvg(secondaryRight, rightLanguages),
    "tech-stack.svg": renderTechStackSvg(),
  };

  for (const link of CONFIG.connectLinks) {
    outputs[link.filename] = renderConnectCardSvg(link);
  }

  for (const [filename, content] of Object.entries(outputs)) {
    const target = path.join(ASSETS_DIR, filename);
    fs.writeFileSync(target, content, "utf8");
    console.log(`Generated assets/${filename} (${content.length} bytes)`);
  }

  console.log("\nSummary of live GitHub data:");
  console.log(`- Featured repo: ${featuredRepo?.full_name} (${featuredLanguages.join(", ")})`);
  console.log(`- Secondary left: ${secondaryLeft?.full_name} (${leftLanguages.join(", ")})`);
  console.log(`- Secondary right: ${secondaryRight?.full_name} (${rightLanguages.join(", ")})`);
}

main().catch((err) => {
  console.error("Failed to generate profile SVGs:", err);
  process.exit(1);
});
