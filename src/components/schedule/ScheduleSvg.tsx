import { forwardRef, type ReactNode } from 'react';
import { tokens } from '../../lib/themes';
import { ALL_DAYS, colourIndex, dayDiff, daySummary, finalsTimeline, fmt12, fmtDate, fmtDuration, parseDate, prepLabel, toMin, ampm } from '../../lib/schedule';
import { DAY_NAMES, type Day, type Program, type ScheduleEntry, type ThemeChoice } from '../../lib/types';

/**
 * The weekly timetable + finals timeline, laid out like reference/schedule-design-v3.svg
 * (coded in reference/schedule-svg-generator.py), rendered from the user's schedule and theme.
 */
const W = 1920;
const P = 80;
const F = "Inter, 'SF Pro Display', 'Segoe UI', Arial, sans-serif";
const M = "'JetBrains Mono', 'SF Mono', Menlo, monospace";
const tw = (s: string, size: number, k = 0.56) => s.length * size * k;
const clip = (s: string, maxW: number, size: number, k = 0.55) => {
  const n = Math.floor(maxW / (size * k));
  return s.length > n ? s.slice(0, Math.max(1, n - 1)).trimEnd() + '…' : s;
};
const wrap = (s: string, maxW: number, size: number) => {
  const n = Math.max(8, Math.floor(maxW / (size * 0.53)));
  const lines: string[] = [];
  let cur = '';
  for (const w of s.split(' ')) {
    if ((cur + ' ' + w).trim().length > n) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
};
const idOf = (code: string) => code.replace(/[^A-Za-z0-9]/g, '');

interface Placed {
  e: ScheduleEntry;
  day: Day;
  s: number;
  en: number;
  room: string;
  online: boolean;
  lane: number;
  lanes: number;
}

/** Side-by-side lanes for meetings that overlap on the same day. */
function lanesFor(items: Omit<Placed, 'lane' | 'lanes'>[]): Placed[] {
  const sorted = [...items].sort((a, b) => a.s - b.s);
  const out: Placed[] = [];
  let cluster: Placed[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const n = Math.max(1, ...cluster.map((c) => c.lane + 1));
    cluster.forEach((c) => (c.lanes = n));
    out.push(...cluster);
    cluster = [];
  };
  for (const it of sorted) {
    if (it.s >= clusterEnd && cluster.length) flush();
    const used = new Set(cluster.filter((c) => c.en > it.s).map((c) => c.lane));
    let lane = 0;
    while (used.has(lane)) lane++;
    cluster.push({ ...it, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, it.en);
  }
  if (cluster.length) flush();
  return out;
}

export interface ScheduleSvgProps {
  schedule: ScheduleEntry[];
  program: Program;
  theme: ThemeChoice;
  name: string;
  termLabel: string;
}

export const ScheduleSvg = forwardRef<SVGSVGElement, ScheduleSvgProps>(function ScheduleSvg({ schedule, program, theme, name, termLabel }, ref) {
  const t = tokens(theme);
  const dark = theme.mode === 'dark';
  const ink = t.text;
  const muted = dark ? '#8A93A8' : '#5B6478';
  const faint = dark ? '#525B70' : '#9AA1B2';
  const sub = dark ? '#A7AFC2' : '#4B5468';
  const strong = dark ? '#F4F6FB' : '#0F172A';
  const line = dark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.10)';
  const col = (code: string) => t.course[colourIndex(schedule, code) % t.course.length];
  const title = (code: string) => program.courses[code]?.title ?? code;
  const out: ReactNode[] = [];
  let k = 0;
  const key = () => k++;

  const text = (x: number, y: number, s: string, size = 16, fill = ink, w = 400, anchor: 'start' | 'middle' | 'end' = 'start', fam = F, extra: Record<string, string | number> = {}) =>
    out.push(
      <text key={key()} x={x} y={y} fontFamily={fam} fontSize={size} fontWeight={w} fill={fill} textAnchor={anchor} {...extra}>
        {s}
      </text>,
    );
  const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, stroke = 'none', sw = 0, extra: Record<string, string | number> = {}) =>
    out.push(<rect key={key()} x={x} y={y} width={Math.max(0, w)} height={Math.max(0, h)} rx={r} fill={fill} stroke={stroke} strokeWidth={sw} {...extra} />);
  const panel = (x: number, y: number, w: number, h: number, r = 24) => rect(x, y, w, h, r, 'url(#panel)', 'url(#edge)', 1.2);
  const section = (y: number, ttl: string, subt: string) => {
    text(P + 4, y, ttl, 34, strong, 800, 'start', F, { letterSpacing: -0.8 });
    text(P + 4, y + 30, subt, 15.5, muted, 500);
  };

  // ---------- data ----------
  const meetings = schedule.flatMap((e) =>
    e.meetings.flatMap((m) => m.days.map((day) => ({ e, day, s: toMin(m.start), en: toMin(m.end), room: m.online ? 'Online' : [m.building, m.room].filter(Boolean).join('/'), online: m.online }))),
  );
  const campus = meetings.filter((m) => !m.online);
  const online = meetings.filter((m) => m.online);
  const startH = campus.length ? Math.min(8, Math.floor(Math.min(...campus.map((m) => m.s)) / 60)) : 8;
  const endH = campus.length ? Math.max(16, Math.ceil(Math.max(...campus.map((m) => m.en)) / 60)) : 16;
  const placed = ALL_DAYS.flatMap((d) => lanesFor(campus.filter((m) => m.day === d)));
  const onlinePlaced = ALL_DAYS.flatMap((d) => lanesFor(online.filter((m) => m.day === d)));
  const credits = schedule.reduce((a, e) => a + (program.courses[e.code]?.credits ?? 0), 0);
  const weekMins = campus.reduce((a, m) => a + (m.en - m.s), 0);
  const finals = finalsTimeline(schedule);

  // ---------- header ----------
  panel(P, 60, W - 2 * P, 300, 32);
  rect(P + 40, 100, 44, 44, 13, 'url(#mark)');
  out.push(
    <path
      key={key()}
      d={`M${P + 52} 114 l10 -5 10 5 -10 5 z M${P + 52} 122 l10 5 10 -5 M${P + 52} 130 l10 5 10 -5`}
      fill="none"
      stroke="#05060A"
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />,
  );
  text(P + 100, 118, 'CS PATHWAY · SEMESTER SCHEDULE', 13, muted, 700, 'start', F, { letterSpacing: 2 });
  text(P + 100, 139, `${program.name} · ${program.university}`, 14, faint, 500);
  const badgeW = Math.max(220, tw(termLabel, 14, 0.58) + 60);
  rect(W - P - 40 - badgeW, 98, badgeW, 40, 20, `${t.accent}1F`, `${t.accent}73`, 1);
  out.push(<circle key={key()} cx={W - P - 40 - badgeW + 22} cy={118} r={5} fill={t.accent} />);
  text(W - P - 40 - badgeW + 38, 123, termLabel, 14, t.accent, 600);
  out.push(
    <text key={key()} x={P + 40} y={232} fontFamily={F} fontSize={76} fontWeight={800} letterSpacing={-2} fill={strong}>
      Hello, <tspan fill="url(#hello)">{name}</tspan>
    </text>,
  );
  const days = ALL_DAYS.filter((d) => meetings.some((m) => m.day === d));
  text(
    P + 44,
    286,
    schedule.length
      ? `Your semester at a glance: ${schedule.length} course${schedule.length > 1 ? 's' : ''}, ${credits} credit hours, classes on ${days.map((d) => DAY_NAMES[d].slice(0, 3)).join(' / ') || 'no set days'}.`
      : 'Add your class sections to see your week here.',
    20,
    sub,
  );
  text(
    P + 44,
    318,
    [online.length ? `${[...new Set(online.map((o) => o.e.code))].join(', ')} ${new Set(online.map((o) => o.e.code)).size > 1 ? 'are' : 'is'} online.` : '', finals.length ? `Finals run ${fmtDate(finals[0].date, { day: 'numeric', month: 'short' })} – ${fmtDate(finals[finals.length - 1].date, { day: 'numeric', month: 'short' })}.` : '']
      .filter(Boolean)
      .join(' '),
    20,
    sub,
  );

  // ---------- tiles ----------
  const tiles: [string, string, string, string][] = [
    ['Credit hours', String(credits), `of a ${program.caps.regular}-hour maximum`, t.status.done],
    ['Courses', String(schedule.length), `${meetings.length} meeting${meetings.length !== 1 ? 's' : ''} a week`, t.accent2],
    ['Time in class / week', fmtDuration(weekMins).replace(' m', 'm'), online.length ? '+ online classes' : 'on campus', t.accent],
    ['First final', finals[0] ? fmtDate(finals[0].date, { day: 'numeric', month: 'short' }) : '—', finals[0] ? `${finals[0].code} · ${fmtDate(finals[0].date, { weekday: 'short' })}` : 'No exam dates yet', t.course[2]],
  ];
  const tW = (W - 2 * P - 3 * 20) / 4;
  tiles.forEach(([kk, v, s, c], i) => {
    const x = P + i * (tW + 20), y = 390;
    panel(x, y, tW, 150, 22);
    out.push(<circle key={key()} cx={x + 30} cy={y + 36} r={5} fill={c} />);
    text(x + 44, y + 41, kk.toUpperCase(), 12.5, muted, 700, 'start', F, { letterSpacing: 1.2 });
    text(x + 26, y + 100, v, 44, strong, 800, 'start', F, { letterSpacing: -1 });
    text(x + 26, y + 130, s, 14.5, muted, 500);
    if (kk === 'Credit hours') {
      rect(x + tW - 130, y + 88, 100, 8, 4, line);
      rect(x + tW - 130, y + 88, Math.min(100, (100 * credits) / program.caps.regular), 8, 4, 'url(#loadbar)');
    }
  });

  // ---------- weekly timetable ----------
  section(620, 'Weekly schedule', 'Each block shows course code, section, name, time, room and duration.');
  const gx = P, gy = 690, gw = W - 2 * P;
  const tc = 74, dw = (gw - tc - 28) / 5, ph = 80, legendH = 64, headH = 78;
  const top = gy + legendH + headH + 18;
  const gridH = (endH - startH) * ph;
  const eveH = 96;
  const eveY = top + gridH + 26;
  const gh = (onlinePlaced.length ? eveY + eveH + 22 : top + gridH + 26) - gy;
  panel(gx, gy, gw, gh, 26);

  // key chips
  let lx = gx + 26;
  let ly = gy + 24;
  text(lx, ly + 18, 'KEY', 10, faint, 800, 'start', F, { letterSpacing: 1.5 });
  lx += 44;
  for (const e of schedule) {
    const c = col(e.code), sec = `S${e.section || '?'}`;
    const w = tw(e.code, 12, 0.62) + tw(sec, 10, 0.62) + 52;
    if (lx + w > gx + gw - 24) break; // one row of chips, like the reference
    rect(lx, ly, w, 30, 15, dark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.7)', c, 1, { strokeOpacity: 0.45 });
    out.push(<circle key={key()} cx={lx + 15} cy={ly + 15} r={4.5} fill={c} />);
    text(lx + 27, ly + 19.5, e.code, 12, ink, 700, 'start', M);
    text(lx + 27 + tw(e.code, 12, 0.62) + 6, ly + 19.5, sec, 10, c, 800, 'start', M);
    lx += w + 8;
  }
  out.push(<line key={key()} x1={gx + 24} y1={gy + legendH + 6} x2={gx + gw - 24} y2={gy + legendH + 6} stroke={line} />);

  // day headers with summaries
  const hy = gy + legendH + 18;
  ALL_DAYS.forEach((d, i) => {
    const x = gx + tc + i * dw;
    rect(x + 5, hy, dw - 10, headH - 12, 14, dark ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.6)', line, 1);
    text(x + 20, hy + 27, DAY_NAMES[d], 16, strong, 750);
    const sm = daySummary(schedule, d);
    if (sm) {
      const morning = sm.end <= 13 * 60, afternoon = sm.start >= 12 * 60;
      const tag = morning ? 'MORNINGS' : afternoon ? 'AFTERNOONS' : 'ALL DAY';
      text(x + dw - 20, hy + 27, tag, 9.5, morning ? t.status.cur : afternoon ? t.status.done : t.status.plan, 800, 'end', F, { letterSpacing: 1.2 });
      text(x + 20, hy + 50, `${sm.count} class${sm.count > 1 ? 'es' : ''}  ·  ${fmtDuration(sm.mins)} in class  ·  on campus ${fmt12(sm.start)} – ${fmt12(sm.end)}`, 10, muted, 600);
    } else {
      text(x + dw - 20, hy + 27, 'FREE', 9.5, faint, 800, 'end', F, { letterSpacing: 1.2 });
      text(x + 20, hy + 50, online.some((o) => o.day === d) ? 'No classes on campus' : 'No classes', 10, muted, 600);
    }
    if (i) out.push(<line key={key()} x1={x} y1={top} x2={x} y2={top + gridH} stroke={line} strokeOpacity={0.75} />);
  });

  // hour grid: 10px hour labels, 8px AM/PM and :30 marks
  for (let h = startH; h <= endH; h++) {
    const y = top + (h - startH) * ph;
    out.push(<line key={key()} x1={gx + tc - 6} y1={y} x2={gx + gw - 28} y2={y} stroke={line} strokeDasharray={h === startH || h === endH ? '0' : '2 4'} />);
    text(gx + tc - 14, y + 3.5, `${h > 12 ? h - 12 : h}:00`, 10, muted, 600, 'end', M);
    text(gx + tc - 14, y + 14, h < 12 ? 'AM' : 'PM', 8, faint, 700, 'end', M);
    if (h < endH) {
      out.push(<line key={key()} x1={gx + tc} y1={y + ph / 2} x2={gx + gw - 28} y2={y + ph / 2} stroke={line} strokeOpacity={0.35} />);
      text(gx + tc - 14, y + ph / 2 + 3, ':30', 8, faint, 600, 'end', M);
    }
  }

  const block = (m: Placed, x: number, y: number, w: number, hh: number, dashed: boolean) => {
    const c = col(m.e.code), id = idOf(m.e.code);
    const g: ReactNode[] = [];
    const push = (n: ReactNode) => g.push(n);
    const small = w < 200;
    push(<rect key="b" x={x} y={y} width={w} height={hh} rx={12} fill={`url(#c${id})`} stroke={c} strokeWidth={1.2} strokeOpacity={0.7} strokeDasharray={dashed ? '6 3' : undefined} />);
    push(<rect key="bar" x={x + 7} y={y + 8} width={3.5} height={Math.max(4, hh - 16)} rx={1.75} fill={c} />);
    push(
      <text key="code" x={x + 20} y={y + 17} fontFamily={M} fontSize={11.5} fontWeight={800} fill={c}>
        {m.e.code}
      </text>,
    );
    const sx = x + 20 + tw(m.e.code, 11.5, 0.62) + 8;
    if (!small) {
      push(<rect key="sb" x={sx} y={y + 7} width={44} height={14} rx={7} fill={c} fillOpacity={0.22} />);
      push(
        <text key="sec" x={sx + 22} y={y + 17.5} fontFamily={M} fontSize={8.5} fontWeight={800} fill={c} textAnchor="middle">
          {`SEC ${m.e.section || '?'}`}
        </text>,
      );
      push(
        <text key="room" x={x + w - 12} y={y + 17} fontFamily={M} fontSize={9.5} fontWeight={600} fill={sub} textAnchor="end">
          {m.online ? 'ONLINE' : clip(m.room || 'Room TBA', w - (sx - x) - 70, 9.5, 0.62)}
        </text>,
      );
    }
    push(
      <text key="title" x={x + 20} y={y + 34} fontFamily={F} fontSize={12.5} fontWeight={700} fill={strong}>
        {clip(title(m.e.code), w - 32, 12.5)}
      </text>,
    );
    const ty = hh > 70 ? y + hh - 8 : y + Math.min(49, hh - 6);
    if (hh >= 44)
      push(
        <text key="time" x={x + 20} y={ty} fontFamily={M} fontSize={9.5} fontWeight={600} fill={sub}>
          {`${fmt12(m.s)} – ${fmt12(m.en)} ${ampm(m.en)}`}
        </text>,
      );
    if (hh >= 44 && !small)
      push(
        <text key="dur" x={x + w - 12} y={ty} fontFamily={M} fontSize={9} fontWeight={600} fill={muted} textAnchor="end">
          {`${m.en - m.s} min`}
        </text>,
      );
    out.push(
      <g key={key()} id={`${m.e.code} S${m.e.section} ${DAY_NAMES[m.day]}`}>
        {g}
      </g>,
    );
  };

  for (const m of placed) {
    const di = ALL_DAYS.indexOf(m.day);
    const laneW = (dw - 10) / m.lanes;
    const x = gx + tc + di * dw + 5 + m.lane * laneW;
    const y = top + ((m.s - startH * 60) / 60) * ph + 2;
    const hh = ((m.en - m.s) / 60) * ph - 4;
    block(m, x, y, laneW - (m.lanes > 1 ? 4 : 0), hh, false);
  }
  if (!campus.length && !online.length) text(gx + gw / 2, top + gridH / 2, 'No classes yet. Add a section to fill your week.', 16, faint, 600, 'middle');

  // evening band for online classes
  if (onlinePlaced.length) {
    const firstOnline = Math.min(...online.map((o) => o.s));
    out.push(<line key={key()} x1={gx + 24} y1={eveY - 12} x2={gx + gw - 24} y2={eveY - 12} stroke={line} strokeDasharray="2 6" />);
    const lbl = `ONLINE CLASSES · ${fmt12(firstOnline)} ${ampm(firstOnline)}`;
    const lw = tw(lbl, 9.5, 0.62) + 40;
    rect(gx + gw / 2 - lw / 2, eveY - 22, lw, 20, 10, dark ? t.bg2 : '#FFFFFF', line, 1);
    text(gx + gw / 2, eveY - 8, lbl, 9.5, muted, 700, 'middle', M);
    text(gx + tc - 14, eveY + 38, fmt12(firstOnline), 10, muted, 600, 'end', M);
    text(gx + tc - 14, eveY + 49, ampm(firstOnline), 8, faint, 700, 'end', M);
    ALL_DAYS.forEach((d, i) => {
      const x = gx + tc + i * dw + 5, y = eveY + 12, w = dw - 10, hh = 62;
      const items = onlinePlaced.filter((o) => o.day === d);
      if (!items.length) {
        rect(x, y, w, hh, 12, dark ? 'rgba(255,255,255,0.015)' : 'rgba(255,255,255,0.5)', line, 1, { strokeDasharray: '3 5' });
        text(x + w / 2, y + 36, 'No online class', 10, faint, 600, 'middle');
      } else
        items.forEach((m) => {
          const laneW = w / m.lanes;
          block(m, x + m.lane * laneW, y, laneW - (m.lanes > 1 ? 4 : 0), hh, true);
        });
    });
  }

  // ---------- finals timeline ----------
  let y0 = gy + gh + 90;
  if (finals.length) {
    const first = parseDate(finals[0].date), last = parseDate(finals[finals.length - 1].date);
    const span = Math.min(21, dayDiff(first, last) + 1);
    section(y0, 'Final exam schedule', `${fmtDate(finals[0].date, { day: 'numeric', month: 'long' })} – ${fmtDate(finals[finals.length - 1].date, { day: 'numeric', month: 'long', year: 'numeric' })} · ${finals.length} exam${finals.length > 1 ? 's' : ''} over ${dayDiff(first, last) + 1} days`);
    const py = y0 + 60, ph2 = 300;
    const colw = (W - 2 * P) / span;
    panel(P, py, W - 2 * P, ph2, 26);
    for (let i = 0; i < span; i++) {
      const day = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
      const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
      const x = P + i * colw;
      if (i) out.push(<line key={key()} x1={x} y1={py + 24} x2={x} y2={py + ph2 - 24} stroke={line} strokeOpacity={0.75} />);
      const ex = finals.filter((f) => f.date === iso);
      const isEx = ex.length > 0;
      text(x + colw / 2, py + 44, day.toLocaleDateString('en-GB', { weekday: 'short' }).toUpperCase(), 12.5, isEx ? ink : muted, 700, 'middle', F, { letterSpacing: 1.5 });
      text(x + colw / 2, py + 86, String(day.getDate()), 36, isEx ? strong : faint, 800, 'middle');
      text(x + colw / 2, py + 108, day.toLocaleDateString('en-GB', { month: 'short' }), 13, muted, 600, 'middle');
      if (isEx) {
        const bh = ex.length > 1 ? 150 / ex.length - 4 : 150;
        ex.forEach((f, j) => {
          const c = col(f.code), id = idOf(f.code);
          const bx = x + 8, bw = colw - 16, by = py + 128 + j * (bh + 6);
          rect(bx, by, bw, bh, 16, `url(#c${id})`, c, 1.4, { strokeOpacity: 0.7 });
          rect(bx + 12, by + 14, bw - 24, 4, 2, c);
          const tight = f.prepDays !== null && f.prepDays <= 1;
          const badge = (tight ? '⚠ ' : '✓ ') + prepLabel(f.prepDays);
          const bwid = Math.min(bw - 20, tw(badge, 9.5, 0.6) + 14);
          rect(bx + 10, by + 24, bwid, 16, 8, tight ? t.status.fail : t.status.done, 'none', 0, { fillOpacity: 0.18 });
          text(bx + 17, by + 35.5, clip(badge, bwid - 10, 9.5, 0.6), 9.5, tight ? t.status.fail : t.status.done, 700);
          text(bx + 14, by + 58, f.code, 12, c, 800, 'start', M);
          if (bh > 100) wrap(title(f.code), bw - 28, 13.5).slice(0, 3).forEach((l, li) => text(bx + 14, by + 79 + li * 18, clip(l, bw - 28, 13.5), 13.5, strong, 700));
          if (f.start && f.end) text(bx + 14, by + bh - 12, clip(`${fmt12(toMin(f.start))}–${fmt12(toMin(f.end))} ${ampm(toMin(f.end))}`, bw - 24, 10.5, 0.62), 10.5, sub, 600, 'start', M);
        });
      } else {
        rect(x + 10, py + 128, colw - 20, 150, 16, 'none', line, 1, { strokeDasharray: '4 5' });
        text(x + colw / 2, py + 208, colw > 70 ? 'Study day' : '·', 13, faint, 600, 'middle');
      }
    }
    y0 = py + ph2 + 70;
  }

  // footer
  text(P + 4, y0, 'Times, rooms, sections and exam slots as entered in CS Pathway. Difficulty ratings and prep-day counts are estimates.', 13, faint, 500);
  text(P + 4, y0 + 22, `Generated for ${name} · CS Pathway v0.1 · ${program.university}`, 13, faint, 500);
  const H = y0 + 60;

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Weekly schedule and finals for ${name}`} className="schedule-svg">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={t.bg2} />
          <stop offset="1" stopColor={t.bg} />
        </linearGradient>
        <linearGradient id="panel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={dark ? '#FFFFFF' : '#FFFFFF'} stopOpacity={dark ? 0.075 : 0.85} />
          <stop offset="0.5" stopColor={dark ? '#FFFFFF' : '#FFFFFF'} stopOpacity={dark ? 0.03 : 0.6} />
          <stop offset="1" stopColor={dark ? '#FFFFFF' : '#FFFFFF'} stopOpacity={dark ? 0.05 : 0.75} />
        </linearGradient>
        <linearGradient id="edge" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={dark ? '#FFFFFF' : '#0F172A'} stopOpacity={dark ? 0.3 : 0.14} />
          <stop offset="0.35" stopColor={dark ? '#FFFFFF' : '#0F172A'} stopOpacity={0.06} />
          <stop offset="0.7" stopColor={dark ? '#FFFFFF' : '#0F172A'} stopOpacity={0.05} />
          <stop offset="1" stopColor={dark ? '#FFFFFF' : '#0F172A'} stopOpacity={dark ? 0.16 : 0.1} />
        </linearGradient>
        {t.blobs.map((b, i) => (
          <radialGradient key={b + i} id={`g${i}`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor={b} stopOpacity={dark ? 0.5 : 0.35} />
            <stop offset="1" stopColor={b} stopOpacity={0} />
          </radialGradient>
        ))}
        <linearGradient id="hello" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={strong} />
          <stop offset="0.5" stopColor={t.accent} />
          <stop offset="1" stopColor={t.accent2} />
        </linearGradient>
        <linearGradient id="mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={t.accent} />
          <stop offset="0.5" stopColor={t.accent2} />
          <stop offset="1" stopColor={t.status.done} />
        </linearGradient>
        <linearGradient id="loadbar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={t.accent} />
          <stop offset="1" stopColor={t.status.done} />
        </linearGradient>
        {[...new Set(schedule.map((e) => e.code))].map((code) => (
          <linearGradient key={code} id={`c${idOf(code)}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={col(code)} stopOpacity={dark ? 0.3 : 0.2} />
            <stop offset="1" stopColor={col(code)} stopOpacity={dark ? 0.1 : 0.06} />
          </linearGradient>
        ))}
      </defs>
      <rect width={W} height={H} fill="url(#bg)" />
      <g id="Ambient">
        {[
          [200, 120, 620, 0],
          [1750, 700, 560, 1],
          [700, 1500, 620, 2],
          [150, 2000, 480, 3],
        ].map(([cx, cy, r, g]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={`url(#g${g})`} />
        ))}
      </g>
      {out}
    </svg>
  );
});
