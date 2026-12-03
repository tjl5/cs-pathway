// Extracts public/programs/uob-bsc-cs-2024.json from reference/legacy-planner.html.
// Run: node scripts/extract-program.mjs
// The legacy page holds the course data (add(...), MEL, GB, GH, CATS, REQ); the
// semester order comes from reference/uob-bsc-cs-2024-study-plan.pdf.
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../reference/legacy-planner.html', import.meta.url), 'utf8');
const start = html.indexOf('const C = {};');
const end = html.indexOf('/* ---------- Academic record');
if (start < 0 || end < 0) throw new Error('Could not find the data block in legacy-planner.html');
const ctx = {};
vm.runInNewContext(html.slice(start, end) + '\nthis.out={C,CATS,REQ,TYPE_NAMES,TOTAL};', ctx);
const { C, CATS, REQ, TYPE_NAMES, TOTAL } = ctx.out;

const courses = {};
for (const [code, c] of Object.entries(C)) {
  const o = {
    title: c.t, lec: c.l, prac: c.p, credits: c.c, type: c.type,
    prereqs: c.pre || [], majorGpa: !!c.gpa, category: c.cat,
    description: c.d, difficulty: c.diff, difficultyReason: c.why,
  };
  if (c.topics) o.topics = c.topics;
  if (c.tip) o.tip = c.tip;
  if (c.coreq) o.coreq = c.coreq;
  if (c.g) o.group = c.g;
  if (c.brief) o.brief = true;
  if (c.slot) o.slot = c.slot;
  courses[code] = o;
}
// Placeholder slots the 2024 study plan uses but the legacy record never needed.
const slot = (title, group, credits, desc) => ({
  title, lec: 3, prac: 0, credits, type: 'GSE', prereqs: [], majorGpa: false, category: 'slot',
  description: desc, difficulty: 0, difficultyReason: '', slot: group,
});
courses['GSE-S'] = slot('Science Elective', 'GSE-S', 4, 'A placeholder for your science general studies elective (suggested: CHEMY 101, BIOLS 102 or PHYCS 102). Drop one onto this term to replace it.');
courses['GSE-B'] = slot('Business Elective', 'GSE-B', 3, 'A placeholder for your business general studies elective (suggested: ACC 112, MGT 230, MKT 261 or ECON 140). Drop one onto this term to replace it.');
courses['GSE-H'].slot = 'GSE-H';
for (let i = 1; i <= 4; i++) courses['ME-' + i].slot = 'ME';

const byCat = (pred) => Object.keys(courses).filter((k) => !courses[k].slot && pred(courses[k]));

const program = {
  id: 'uob-bsc-cs-2024',
  university: 'University of Bahrain',
  universityShort: 'UoB',
  name: 'B.Sc. Computer Science (2024 plan)',
  version: '2024',
  totalCredits: TOTAL,
  caps: { regular: 19, graduating: 22, summer: 10, summerMaxCourses: 3 },
  requirementTargets: Object.fromEntries(Object.entries(REQ).map(([k, [label, target]]) => [k, { label, target }])),
  typeNames: TYPE_NAMES,
  categories: CATS,
  semesters: [
    { id: 'y1s1', label: 'Year 1 · Semester 1', number: 1, kind: 'regular', courses: ['ITCE 101', 'ITCS 106', 'ENGL 157', 'MATHS 101', 'PHYCS 101'] },
    { id: 'y1s2', label: 'Year 1 · Semester 2', number: 2, kind: 'regular', courses: ['ITCS 107', 'GSE-S', 'ARAB 110', 'MATHS 102'] },
    { id: 'y2s3', label: 'Year 2 · Semester 3', number: 3, kind: 'regular', courses: ['ISLM 101', 'ITCS 214', 'STAT 273', 'ITNE 233', 'ITCS 258'] },
    { id: 'y2s4', label: 'Year 2 · Semester 4', number: 4, kind: 'regular', courses: ['ITCC 240', 'ITCS 223', 'ITCS 285', 'ENGL 219', 'MATHS 211'] },
    { id: 'y3s5', label: 'Year 3 · Semester 5', number: 5, kind: 'regular', courses: ['ITCS 347', 'ITCS 316', 'ITCS 333', 'ITSE 389', 'ITCS 396', 'GSE-B'] },
    { id: 'y3s6', label: 'Year 3 · Semester 6', number: 6, kind: 'regular', courses: ['ITCS 317', 'ITCS 325', 'ITCS 303', 'HIST 122', 'ITCS 355', 'ITSE 489'] },
    { id: 'y3su', label: 'Industrial Training (summer)', number: 6, kind: 'summer', courses: ['ITCS 483'] },
    { id: 'y4s7', label: 'Year 4 · Semester 7', number: 7, kind: 'regular', courses: ['ITCS 428', 'ITCS 433', 'ME-1', 'ME-2', 'ITCS 498'] },
    { id: 'y4s8', label: 'Year 4 · Semester 8', number: 8, kind: 'regular', courses: ['HRLC 107', 'ME-3', 'ME-4', 'GSE-H', 'ITCS 441'] },
  ],
  electiveGroups: {
    ME: { label: 'Major electives', slot: 'ME', count: 4, credits: 12, codes: byCat((c) => c.type === 'ME') },
    'GSE-S': { label: 'General studies · Science', slot: 'GSE-S', count: 1, codes: byCat((c) => c.group === 'sci') },
    'GSE-B': { label: 'General studies · Business', slot: 'GSE-B', count: 1, codes: byCat((c) => c.group === 'bus') },
    'GSE-H': { label: 'General studies · Humanities & Social', slot: 'GSE-H', count: 1, codes: byCat((c) => c.group === 'hum') },
  },
  courses,
};

// Sanity checks against the study plan.
const planCredits = program.semesters.flatMap((s) => s.courses).reduce((a, c) => a + courses[c].credits, 0);
if (planCredits !== TOTAL) throw new Error(`Study plan sums to ${planCredits}, expected ${TOTAL}`);
const targetSum = Object.values(program.requirementTargets).reduce((a, r) => a + r.target, 0);
if (targetSum !== TOTAL) throw new Error(`Requirement targets sum to ${targetSum}`);
for (const s of program.semesters) for (const c of s.courses) if (!courses[c]) throw new Error('Unknown course ' + c);

writeFileSync(new URL('../public/programs/uob-bsc-cs-2024.json', import.meta.url), JSON.stringify(program, null, 2) + '\n');
writeFileSync(new URL('../public/programs/index.json', import.meta.url), JSON.stringify({
  programs: [
    { id: program.id, university: program.university, universityShort: 'UoB', name: program.name, file: 'uob-bsc-cs-2024.json', available: true },
  ],
}, null, 2) + '\n');
console.log(`Wrote ${Object.keys(courses).length} courses, ${planCredits} plan credits.`);
