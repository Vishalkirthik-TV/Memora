import { useEffect, useRef, useState } from 'react';

interface AsciiFrame {
  spark: string[];
  sanctuary: string[];
}

const baseFrame: AsciiFrame = {
  spark: [
    '             ✦             ',
    '          ·  │  ·          ',
    '        ˚  ╲ │ ╱  ˚        ',
    '      ─────  ●  ─────      ',
    '        ˚  ╱ │ ╲  ˚        ',
  ],
  sanctuary: [
    '                ╱╲                ',
    '               ╱  ╲               ',
    '              ╱ ░░ ╲              ',
    '             ╱ ▒▒▒▒ ╲             ',
    '            ╱ ▓▓▓▓▓▓ ╲            ',
    '           ╱ ╭──────╮ ╲           ',
    '          ╱  │ ●──○ │  ╲          ',
    '         ╱   │ ╲  ╱ │   ╲         ',
    '        ╱    │  ◎   │    ╲        ',
    '       ╱  ╭──┴──────┴──╮  ╲       ',
    '      ╱   │  FAMILIAR  │   ╲      ',
    '     ╱    │   CIRCLE   │    ╲     ',
    '    ╱  ░░ │  ● · ○ · ● │ ░░  ╲    ',
    '   ╱ ▒▒▒▒ │  MEMORIES  │ ▒▒▒▒ ╲   ',
    '  ╱ ▓▓▓▓▓ │  & STORIES │ ▓▓▓▓▓ ╲  ',
    ' ╱────────┴────────────┴────────╲ ',
  ],
};

const frames: AsciiFrame[] = [
  baseFrame,
  {
    spark: [
      '             ✶             ',
      '          ˚  │  ˚          ',
      '        ·  ╲ │ ╱  ·        ',
      '      ─────  ◎  ─────      ',
      '        ·  ╱ │ ╲  ·        ',
    ],
    sanctuary: [
      '                ╱╲                ',
      '               ╱  ╲               ',
      '              ╱ ▒▒ ╲              ',
      '             ╱ ▓▓▓▓ ╲             ',
      '            ╱ ░░░░░░ ╲            ',
      '           ╱ ╭──────╮ ╲           ',
      '          ╱  │ ◎──● │  ╲          ',
      '         ╱   │ ╲  ╱ │   ╲         ',
      '        ╱    │  ●   │    ╲        ',
      '       ╱  ╭──┴──────┴──╮  ╲       ',
      '      ╱   │  FAMILIAR  │   ╲      ',
      '     ╱    │   CIRCLE   │    ╲     ',
      '    ╱  ▒▒ │  ◎ · ● · ◎ │ ▒▒  ╲    ',
      '   ╱ ▓▓▓▓ │  MEMORIES  │ ▓▓▓▓ ╲   ',
      '  ╱ ░░░░░ │  & STORIES │ ░░░░░ ╲  ',
      ' ╱────────┴────────────┴────────╲ ',
    ],
  },
  {
    spark: [
      '             ✦             ',
      '          *  │  *          ',
      '        ˚  ╲ │ ╱  ˚        ',
      '      ─────  ✦  ─────      ',
      '        ˚  ╱ │ ╲  ˚        ',
    ],
    sanctuary: [
      '                ╱╲                ',
      '               ╱  ╲               ',
      '              ╱ ▓▓ ╲              ',
      '             ╱ ░░░░ ╲             ',
      '            ╱ ▒▒▒▒▒▒ ╲            ',
      '           ╱ ╭──────╮ ╲           ',
      '          ╱  │ ○──◎ │  ╲          ',
      '         ╱   │ ╲  ╱ │   ╲         ',
      '        ╱    │  ✦   │    ╲        ',
      '       ╱  ╭──┴──────┴──╮  ╲       ',
      '      ╱   │  FAMILIAR  │   ╲      ',
      '     ╱    │   CIRCLE   │    ╲     ',
      '    ╱  ▓▓ │  ○ · ◎ · ○ │ ▓▓  ╲    ',
      '   ╱ ░░░░ │  MEMORIES  │ ░░░░ ╲   ',
      '  ╱ ▒▒▒▒▒ │  & STORIES │ ▒▒▒▒▒ ╲  ',
      ' ╱────────┴────────────┴────────╲ ',
    ],
  },
  {
    spark: [
      '             ✧             ',
      '          ·  │  ·          ',
      '        *  ╲ │ ╱  *        ',
      '      ─────  ◎  ─────      ',
      '        ·  ╱ │ ╲  ·        ',
    ],
    sanctuary: [
      '                ╱╲                ',
      '               ╱  ╲               ',
      '              ╱ ▒▒ ╲              ',
      '             ╱ ░░░░ ╲             ',
      '            ╱ ▓▓▓▓▓▓ ╲            ',
      '           ╱ ╭──────╮ ╲           ',
      '          ╱  │ ●──● │  ╲          ',
      '         ╱   │ ╲  ╱ │   ╲         ',
      '        ╱    │  ◎   │    ╲        ',
      '       ╱  ╭──┴──────┴──╮  ╲       ',
      '      ╱   │  FAMILIAR  │   ╲      ',
      '     ╱    │   CIRCLE   │    ╲     ',
      '    ╱  ▒▒ │  ● · ◎ · ● │ ▒▒  ╲    ',
      '   ╱ ░░░░ │  MEMORIES  │ ░░░░ ╲   ',
      '  ╱ ▓▓▓▓▓ │  & STORIES │ ▓▓▓▓▓ ╲  ',
      ' ╱────────┴────────────┴────────╲ ',
    ],
  },
];

// Left flank: Calm Voice Memory Waveform & Memory Garden Horizon
const leftFlankFrames: string[][] = [
  [
    '   ·   ˚    ✦          ',
    '  ╭───●─────────○      ',
    '  │  VOICE · NOTE      ',
    '  │  ▁▃▅▇▅▃▂▅▇▆▃▁      ',
    '  ╰─────────────·  ˚   ',
    '    ╲    ·             ',
    '     ◎ ─── ✿ ─── ·     ',
  ],
  [
    '   ˚   ·    ✧          ',
    '  ╭───◎─────────●      ',
    '  │  VOICE · NOTE      ',
    '  │  ▂▅▇▅▃▅▆▇▅▂▁▃      ',
    '  ╰─────────────˚  ·   ',
    '    ╲    ˚             ',
    '     ● ─── ✿ ─── ˚     ',
  ],
  [
    '   ·   *    ✦          ',
    '  ╭───○─────────◎      ',
    '  │  VOICE · NOTE      ',
    '  │  ▃▆▅▃▂▆▇▅▃▁▂▅      ',
    '  ╰─────────────·  *   ',
    '    ╲    ·             ',
    '     ✦ ─── ✿ ─── ·     ',
  ],
  [
    '   ˚   ·    ✶          ',
    '  ╭───●─────────◎      ',
    '  │  VOICE · NOTE      ',
    '  │  ▁▂▆▇▆▃▁▃▅▇▅▂      ',
    '  ╰─────────────˚  ·   ',
    '    ╲    *             ',
    '     ◎ ─── ✿ ─── ˚     ',
  ],
];

// Right flank: Orbiting Memory Constellation & Care Signals
const rightFlankFrames: string[][] = [
  [
    '       ✦   ·   ˚       ',
    '     ╭───◎───●         ',
    '     │   │   ╰───○     ',
    '   · ╯   ✦       │     ',
    '         │   ╭───●     ',
    '     ˚   ╰───◎         ',
    '   ░▒▓ CARE · CUE ▓▒░  ',
  ],
  [
    '       ✶   ˚   ·       ',
    '     ╭───●───◎         ',
    '     │   │   ╰───●     ',
    '   ˚ ╯   ✧       │     ',
    '         │   ╭───◎     ',
    '     ·   ╰───●         ',
    '   ▒▓░ CARE · CUE ░▓▒  ',
  ],
  [
    '       ✧   ·   *       ',
    '     ╭───○───●         ',
    '     │   │   ╰───◎     ',
    '   · ╯   ✦       │     ',
    '         │   ╭───○     ',
    '     *   ╰───✦         ',
    '   ▓░▒ CARE · CUE ▒░▓  ',
  ],
  [
    '       ✦   ˚   ·       ',
    '     ╭───◎───○         ',
    '     │   │   ╰───●     ',
    '   * ╯   ✶       │     ',
    '         │   ╭───◎     ',
    '     ·   ╰───●         ',
    '   ▒▓░ CARE · CUE ░▓▒  ',
  ],
];

const floatingParticles = [
  { glyph: '✦', cls: 'ascii-particle ascii-float-1 left-[42%] bottom-[44%] text-[#ed956a]' },
  { glyph: '·', cls: 'ascii-particle ascii-float-2 left-[56%] bottom-[38%] text-white/75' },
  { glyph: '˚', cls: 'ascii-particle ascii-float-3 left-[46%] bottom-[26%] text-[#ffbea0]' },
  { glyph: '✧', cls: 'ascii-particle ascii-float-4 left-[54%] bottom-[52%] text-[#ed956a]' },
  { glyph: '✦', cls: 'ascii-particle ascii-float-2 left-[14%] bottom-[28%] text-[#ed956a]/80' },
  { glyph: '˚', cls: 'ascii-particle ascii-float-3 left-[86%] bottom-[34%] text-white/65' },
  { glyph: '✧', cls: 'ascii-particle ascii-float-1 left-[82%] bottom-[68%] text-[#ffbea0]/80' },
];

const skyStarClusterFrames: string[][] = [
  [
    '        ·      ✧          ·        ✦      ˚          ·        ',
    '     ˚     ✶        ·   ˚     ·         ·     ✧    ·     ˚   ',
    '  ✦    ·       ·  ˚    ✧   ·      ˚   ✶     ·         ✦      ',
  ],
  [
    '        ˚      ✦          ·        ✧      ·          ˚        ',
    '     ·     ✧        ˚   ·     ·         ˚     ✦    ·     ·   ',
    '  ✧    ˚       ·  ·    ✦   ˚      ·   ✧     ˚         ✶      ',
  ],
  [
    '        ·      ✶          ˚        ✦      ·          ·        ',
    '     ˚     ✦        ·   ·     ˚         ·     ✧    ˚     ·   ',
    '  ✦    ·       ˚  ·    ✧   ·      *   ✦     ·         ✧      ',
  ],
  [
    '        *      ✧          ·        ✶      ˚          ·        ',
    '     ·     ✦        ·   ˚     ·         ·     ✦    ·     ˚   ',
    '  ✶    ·       ·  ˚    ✦   ·      ˚   ✧     ·         ✦      ',
  ],
];

const brailleRamp = '⠀⠁⠂⠃⠄⠅⠆⠇⠈⠉⠊⠋⠌⠍⠎⠏⠐⠑⠒⠓⠔⠕⠖⠗⠘⠙⠚⠛⠜⠝⠞⠟⠠⠡⠢⠣⠤⠥⠦⠧⠨⠩⠪⠫⠬⠭⠮⠯⠰⠱⠲⠳⠴⠵⠶⠷⠸⠹⠺⠻⠼⠽⠾⣿';
const starGlyphs = ['·', '˚', '+', '*', '✧', '✦'];

function pseudoRand(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function BrailleWaveCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mouse = { x: -9999, y: -9999 };
    const ripples: Array<{ x: number; y: number; radius: number; life: number }> = [];

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      width = Math.max(320, Math.floor(rect?.width ?? window.innerWidth));
      height = Math.max(420, Math.floor(rect?.height ?? 620));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    window.addEventListener('resize', resize);

    const handleMove = (event: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = event.clientX - rect.left;
      mouse.y = event.clientY - rect.top;
    };

    const handleLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };

    const handleClick = (event: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      ripples.push({
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        radius: 0,
        life: 1,
      });
    };

    const parent = canvas.parentElement;
    parent?.addEventListener('mousemove', handleMove);
    parent?.addEventListener('mouseleave', handleLeave);
    parent?.addEventListener('click', handleClick);

    let rafId = 0;
    let lastDraw = 0;

    const drawFrame = (timestamp: number) => {
      if (!reducedMotion && timestamp - lastDraw < 45) {
        rafId = window.requestAnimationFrame(drawFrame);
        return;
      }
      lastDraw = timestamp;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const cellW = 14;
      const cellH = 18;
      const cols = Math.ceil(width / cellW);
      const rows = Math.ceil(height / cellH);
      const t = timestamp * 0.0012;

      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        if (!r) continue;
        r.radius += 5.5;
        r.life -= 0.025;
        if (r.life <= 0) ripples.splice(i, 1);
      }

      ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      ctx.textBaseline = 'top';

      for (let y = 0; y < rows; y++) {
        const ny = y / rows;
        const posY = y * cellH;
        // Fade gently at very top and bottom edges
        const edgeV = Math.sin(Math.min(1, Math.max(0, ny)) * Math.PI);

        for (let x = 0; x < cols; x++) {
          const nx = x / cols;
          const posX = x * cellW;

          // Left & right flank waves
          const leftFlankWeight = Math.exp(-Math.pow((nx - 0.08) / 0.16, 2));
          const rightFlankWeight = Math.exp(-Math.pow((nx - 0.92) / 0.16, 2));
          const flankMask = Math.max(leftFlankWeight, rightFlankWeight);

          // Sweeping diagonal Milky Way galaxy band across upper sky (y ~ 0.42 on left -> 0.14 on right)
          const galaxyCenterY = 0.42 - nx * 0.28 + Math.sin(nx * 5.2) * 0.045;
          const galaxyBand =
            Math.exp(-Math.pow((ny - galaxyCenterY) / 0.13, 2)) *
            Math.exp(-Math.pow((nx - 0.56) / 0.46, 2));

          // Keep headline area on left readable while letting upper-center sky shine
          const headlineClearance =
            nx < 0.42 && ny > 0.22 && ny < 0.85
              ? 0.35
              : 1;

          const starSeed = pseudoRand(x, y);
          const isSkyStar = ny < 0.72 && (starSeed > 0.968 || (galaxyBand > 0.35 && starSeed > 0.91));

          const dx = posX - mouse.x;
          const dy = posY - mouse.y;
          const dist = Math.hypot(dx, dy);

          // Render twinkling ASCII stars in the sky & galaxy band
          if (isSkyStar) {
            const twinkle = 0.45 + 0.55 * Math.sin(t * (1.4 + starSeed * 2.2) + starSeed * 25);
            const starIdx = Math.floor(((starSeed - 0.91) / 0.09) * (starGlyphs.length - 1));
            const glyph = starGlyphs[Math.max(0, Math.min(starGlyphs.length - 1, starIdx))] ?? '·';
            const starAlpha = Math.min(0.85, (0.28 + galaxyBand * 0.45) * twinkle * headlineClearance * edgeV);
            if (starAlpha > 0.05) {
              const warmStar = starSeed > 0.975 || galaxyBand > 0.45;
              ctx.fillStyle = warmStar
                ? `rgba(255, 204, 170, ${starAlpha.toFixed(3)})`
                : `rgba(232, 240, 255, ${starAlpha.toFixed(3)})`;
              ctx.fillText(glyph, posX, posY);
            }
            continue;
          }

          const combinedMask = Math.max(flankMask, galaxyBand * 0.88) * headlineClearance;
          if (combinedMask < 0.07) continue;

          const wave1 = Math.sin(nx * 14 + t + ny * 3);
          const wave2 = Math.cos(ny * 10 - t * 0.85 + nx * 4);
          const galaxyDust = galaxyBand > 0.15 ? Math.sin(nx * 24 - ny * 16 + t * 0.6) * 0.4 : 0;
          let val = (wave1 + wave2) * 0.5 + galaxyDust;

          if (dist < 140) {
            const factor = 1 - dist / 140;
            val += Math.sin(dist * 0.08 - t * 4) * factor * 0.9;
          }

          for (const r of ripples) {
            const rDist = Math.hypot(posX - r.x, posY - r.y);
            if (Math.abs(rDist - r.radius) < 36) {
              const ringFactor = 1 - Math.abs(rDist - r.radius) / 36;
              val += ringFactor * r.life * 1.1;
            }
          }

          const normalized = Math.min(1, Math.max(0, (val + 1.2) / 2.4));
          const rampIndex = Math.floor(normalized * (brailleRamp.length - 1));
          const ch = brailleRamp[rampIndex] ?? '⠀';
          if (ch === '⠀') continue;

          const alpha = Math.min(0.45, combinedMask * edgeV * (0.11 + normalized * 0.28));
          if (alpha < 0.03) continue;

          const isWarm = normalized > 0.65 || galaxyBand > 0.45 || dist < 140;
          ctx.fillStyle = isWarm
            ? `rgba(237, 149, 106, ${alpha.toFixed(3)})`
            : `rgba(210, 224, 244, ${(alpha * 0.85).toFixed(3)})`;
          ctx.fillText(ch, posX, posY);
        }
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      parent?.removeEventListener('mousemove', handleMove);
      parent?.removeEventListener('mouseleave', handleLeave);
      parent?.removeEventListener('click', handleClick);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 opacity-90"
    />
  );
}

export default function HeroAsciiArt() {
  const [frameIndex, setFrameIndex] = useState(0);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (media.matches) return;

    const timer = window.setInterval(() => {
      setFrameIndex((current) => (current + 1) % frames.length);
    }, 680);

    return () => window.clearInterval(timer);
  }, []);

  const frame = frames[frameIndex] ?? baseFrame;
  const leftFrame = leftFlankFrames[frameIndex % leftFlankFrames.length] ?? leftFlankFrames[0] ?? [];
  const rightFrame = rightFlankFrames[frameIndex % rightFlankFrames.length] ?? rightFlankFrames[0] ?? [];
  const skyCluster = skyStarClusterFrames[frameIndex % skyStarClusterFrames.length] ?? skyStarClusterFrames[0] ?? [];

  return (
    <>
      <BrailleWaveCanvas />

      {/* Upper-Center Milky Way Star Cluster & Drifting Shooting Star */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-20 z-0 hidden justify-center overflow-hidden select-none lg:flex"
      >
        <div className="relative">
          <pre className="ascii-beacon-glow m-0 font-mono text-[12px] leading-[1.6] tracking-[0.08em] text-[#ffd4bc]/55">
            {skyCluster.join('\n')}
          </pre>
          <span className="ascii-shooting-star font-mono text-[11px] text-[#ffb088]">
            ···──✦
          </span>
        </div>
      </div>

      {/* Left Flank Animated ASCII Waveform & Botanical Constellation */}
      <div
        aria-hidden="true"
        className="ascii-flank-left pointer-events-none absolute bottom-16 left-4 z-0 hidden select-none xl:block"
      >
        <pre className="ascii-sanctuary-float m-0 font-mono text-[11px] leading-[1.45] tracking-[0.04em] text-[#ed956a]/55">
          {leftFrame.join('\n')}
        </pre>
      </div>

      {/* Right Flank Animated ASCII Memory Constellation */}
      <div
        aria-hidden="true"
        className="ascii-flank-right pointer-events-none absolute right-4 top-8 z-0 hidden select-none lg:block"
      >
        <pre className="ascii-beacon-glow m-0 font-mono text-[11px] leading-[1.45] tracking-[0.04em] text-[#ffb088]/55">
          {rightFrame.join('\n')}
        </pre>
      </div>

      {/* Center Rising Memory Sanctuary */}
      <div
        aria-hidden="true"
        className="hero-ascii-stage pointer-events-none absolute inset-x-0 bottom-[68px] z-0 flex flex-col items-center justify-end overflow-hidden select-none opacity-90 max-lg:opacity-30"
      >
        <div className="ascii-glow-breathe pointer-events-none absolute bottom-6 h-[240px] w-[320px] rounded-full bg-[radial-gradient(circle,rgba(237,149,106,0.28)_0%,rgba(214,99,46,0.08)_50%,transparent_75%)] blur-xl" />

        {floatingParticles.map((item, idx) => (
          <span key={idx} className={item.cls}>
            {item.glyph}
          </span>
        ))}

        <pre className="ascii-beacon-glow relative z-10 m-0 font-mono text-[11px] leading-[1.3] tracking-[0.06em] text-[#ffb088] sm:text-[13px]">
          {frame.spark.join('\n')}
        </pre>
        <pre className="ascii-sanctuary-float relative z-10 m-0 font-mono text-[11px] leading-[1.35] tracking-[0.04em] text-white/70 sm:text-[13px]">
          {frame.sanctuary.join('\n')}
        </pre>
      </div>
    </>
  );
}
