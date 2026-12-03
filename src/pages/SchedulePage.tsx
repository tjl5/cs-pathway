import { useMemo, useRef, useState } from 'react';
import { useSignedIn, usePageTitle } from '../lib/app';
import { currentTermLabel } from '../lib/planner';
import { colourIndex, findClashes, findExamClashes, fmtDate, fmtRange, toMin } from '../lib/schedule';
import { tokens } from '../lib/themes';
import { DAY_SHORT, DAYS, type Day, type Meeting, type ScheduleEntry } from '../lib/types';
import { Button, ComingSoon, ConfirmModal, Panel } from '../components/ui/primitives';
import { Icon } from '../components/ui/Icon';
import { useToast } from '../components/ui/Toast';
import { ScheduleSvg } from '../components/schedule/ScheduleSvg';

const blankMeeting = (): Meeting => ({ days: [], start: '09:00', end: '09:50', building: '', room: '', online: false });
const blankEntry = (code = ''): ScheduleEntry => ({ code, section: '', instructor: '', meetings: [blankMeeting()], exam: { date: '', start: '', end: '' } });

function EntryForm({ initial, codes, editing, onSave, onCancel }: { initial: ScheduleEntry; codes: string[]; editing: boolean; onSave: (e: ScheduleEntry) => void; onCancel: () => void }) {
  const { program } = useSignedIn();
  const [e, setE] = useState<ScheduleEntry>(initial);
  const [error, setError] = useState('');
  const setM = (i: number, patch: Partial<Meeting>) => setE({ ...e, meetings: e.meetings.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const toggleDay = (i: number, d: Day) => {
    const m = e.meetings[i];
    setM(i, { days: m.days.includes(d) ? m.days.filter((x) => x !== d) : DAYS.filter((x) => x === d || m.days.includes(x)) });
  };
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!e.code) return setError('Choose a course.');
    if (e.meetings.some((m) => !m.days.length)) return setError('Pick at least one day for every meeting time.');
    if (e.meetings.some((m) => !m.start || !m.end || toMin(m.end) <= toMin(m.start))) return setError('Each meeting needs an end time after its start time.');
    const ex = e.exam;
    if (ex && (ex.start || ex.end) && !ex.date) return setError('Add the exam date, or clear the exam times.');
    if (ex && ex.date && ex.start && ex.end && toMin(ex.end) <= toMin(ex.start)) return setError('The exam must end after it starts.');
    onSave({ ...e, section: e.section.trim(), instructor: e.instructor.trim(), exam: ex && ex.date ? ex : null });
  };
  return (
    <form className="entry-form" onSubmit={submit} noValidate>
      <div className="form-grid">
        <label className="field span2">
          <span>Course</span>
          <select className="select" value={e.code} disabled={editing} onChange={(x) => setE({ ...e, code: x.target.value })}>
            <option value="">Choose a current course…</option>
            {codes.map((c) => (
              <option key={c} value={c}>
                {c} · {program.courses[c]?.title}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Section</span>
          <input className="input" value={e.section} onChange={(x) => setE({ ...e, section: x.target.value })} placeholder="e.g. 1" maxLength={6} />
        </label>
        <label className="field">
          <span>Instructor</span>
          <input className="input" value={e.instructor} onChange={(x) => setE({ ...e, instructor: x.target.value })} placeholder="Optional" maxLength={60} />
        </label>
      </div>

      {e.meetings.map((m, i) => (
        <fieldset key={i} className="meeting">
          <legend>
            Meeting time {e.meetings.length > 1 ? i + 1 : ''}
            {e.meetings.length > 1 && (
              <button type="button" className="mini" onClick={() => setE({ ...e, meetings: e.meetings.filter((_, j) => j !== i) })}>
                Remove
              </button>
            )}
          </legend>
          <div className="day-toggles" role="group" aria-label="Days">
            {DAYS.map((d) => (
              <button type="button" key={d} aria-pressed={m.days.includes(d)} onClick={() => toggleDay(i, d)} title={DAY_SHORT[d]}>
                {d}
              </button>
            ))}
            <span className="faint day-help">U Sun · M Mon · T Tue · W Wed · H Thu</span>
          </div>
          <div className="form-grid">
            <label className="field">
              <span>Start</span>
              <input className="input" type="time" value={m.start} onChange={(x) => setM(i, { start: x.target.value })} />
            </label>
            <label className="field">
              <span>End</span>
              <input className="input" type="time" value={m.end} onChange={(x) => setM(i, { end: x.target.value })} />
            </label>
            <label className="check span2">
              <input type="checkbox" checked={m.online} onChange={(x) => setM(i, { online: x.target.checked })} /> Online class
            </label>
            {!m.online && (
              <>
                <label className="field">
                  <span>Building</span>
                  <input className="input" value={m.building} onChange={(x) => setM(i, { building: x.target.value })} placeholder="e.g. S40" maxLength={20} />
                </label>
                <label className="field">
                  <span>Room</span>
                  <input className="input" value={m.room} onChange={(x) => setM(i, { room: x.target.value })} placeholder="e.g. 2045" maxLength={20} />
                </label>
              </>
            )}
          </div>
        </fieldset>
      ))}
      <button type="button" className="btn sm add-course" onClick={() => setE({ ...e, meetings: [...e.meetings, blankMeeting()] })}>
        <Icon name="plus" /> Add another meeting time (e.g. a lab)
      </button>

      <fieldset className="meeting">
        <legend>Final exam</legend>
        <div className="form-grid three">
          <label className="field">
            <span>Date</span>
            <input className="input" type="date" value={e.exam?.date ?? ''} onChange={(x) => setE({ ...e, exam: { date: x.target.value, start: e.exam?.start ?? '', end: e.exam?.end ?? '' } })} />
          </label>
          <label className="field">
            <span>Start</span>
            <input className="input" type="time" value={e.exam?.start ?? ''} onChange={(x) => setE({ ...e, exam: { date: e.exam?.date ?? '', start: x.target.value, end: e.exam?.end ?? '' } })} />
          </label>
          <label className="field">
            <span>End</span>
            <input className="input" type="time" value={e.exam?.end ?? ''} onChange={(x) => setE({ ...e, exam: { date: e.exam?.date ?? '', start: e.exam?.start ?? '', end: x.target.value } })} />
          </label>
        </div>
      </fieldset>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-foot">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="solid" icon="check">
          {editing ? 'Save changes' : 'Add to schedule'}
        </Button>
      </div>
    </form>
  );
}

export function SchedulePage() {
  const { user, program, update } = useSignedIn();
  const toast = useToast();
  usePageTitle('Schedule');
  const svgRef = useRef<SVGSVGElement>(null);
  const [form, setForm] = useState<{ entry: ScheduleEntry; editing: boolean } | null>(null);
  const [del, setDel] = useState<string | null>(null);
  const current = user.current;
  const scheduled = new Set(user.schedule.map((s) => s.code));
  const unscheduled = current.filter((c) => !scheduled.has(c));
  const clashes = useMemo(() => findClashes(user.schedule), [user.schedule]);
  const examClashes = useMemo(() => findExamClashes(user.schedule), [user.schedule]);
  const t = tokens(user.theme);
  const name = user.displayName || user.username;
  const clashCodes = new Set(clashes.flatMap((c) => [c.a, c.b]));

  const save = (e: ScheduleEntry) => {
    update((u) => ({ ...u, schedule: u.schedule.some((s) => s.code === e.code) ? u.schedule.map((s) => (s.code === e.code ? e : s)) : [...u.schedule, e] }));
    toast(form?.editing ? `${e.code} updated` : `${e.code} added to your schedule`, 'ok');
    setForm(null);
  };

  const download = () => {
    const node = svgRef.current;
    if (!node) return;
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(node);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `cs-pathway-schedule-${currentTermLabel(user.currentTerm).replace(/[^A-Za-z0-9]+/g, '-').toLowerCase()}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Schedule downloaded', 'ok', 'Open the SVG in any browser or design tool.');
  };

  return (
    <main className="page" id="main">
      <div className="page-head">
        <div>
          <h1>Schedule</h1>
          <p>
            {currentTermLabel(user.currentTerm)} · add a section for each course you’re taking, then download your timetable.
          </p>
        </div>
        <div className="actions">
          <Button variant="primary" icon="plus" disabled={!unscheduled.length} onClick={() => setForm({ entry: blankEntry(unscheduled[0]), editing: false })}>
            Add class section
          </Button>
        </div>
      </div>

      <div className="sched-soon">
        <ComingSoon
          name="SIS schedule import"
          description="Upload a screenshot of your SIS registration and your sections, instructors, rooms and finals fill in automatically."
          icon="upload"
        />
      </div>

      {(clashes.length > 0 || examClashes.length > 0) && (
        <div className="warn-stack">
          {clashes.map((c) => (
            <div key={c.label} className="callout red" role="alert">
              <b>⚠ Time clash:</b> {c.label}.
            </div>
          ))}
          {examClashes.map((c) => (
            <div key={c} className="callout red" role="alert">
              <b>⚠ Finals clash:</b> {c}.
            </div>
          ))}
        </div>
      )}

      <div className="sched-layout">
        <Panel title="Your sections" sub={`${user.schedule.length} of ${current.length} current course${current.length !== 1 ? 's' : ''} scheduled`}>
          {current.length === 0 ? (
            <div className="empty-state">
              <Icon name="book" />
              <b>No current courses</b>
              <span>Your schedule is built from the courses you’re taking this semester.</span>
            </div>
          ) : user.schedule.length === 0 ? (
            <div className="empty-state">
              <Icon name="calendar" />
              <b>No sections yet</b>
              <span>Add the section, days, times and room for each course from your registration.</span>
              <Button variant="primary" icon="plus" onClick={() => setForm({ entry: blankEntry(unscheduled[0]), editing: false })}>
                Add your first section
              </Button>
            </div>
          ) : (
            <ul className="entry-list">
              {user.schedule.map((e) => {
                const c = t.course[colourIndex(user.schedule, e.code) % t.course.length];
                return (
                  <li key={e.code} className="entry" style={{ ['--cc' as string]: c }}>
                    <div className="entry-main">
                      <div className="entry-top">
                        <span className="mono">{e.code}</span>
                        {e.section && <span className="sec">Sec {e.section}</span>}
                        {clashCodes.has(e.code) && <span className="tag warn">clash</span>}
                      </div>
                      <b>{program.courses[e.code]?.title}</b>
                      {e.meetings.map((m, i) => (
                        <div key={i} className="faint">
                          {m.days.map((d) => DAY_SHORT[d]).join(' · ')} · {fmtRange(m.start, m.end)} · {m.online ? 'Online' : [m.building, m.room].filter(Boolean).join(' ') || 'Room TBA'}
                        </div>
                      ))}
                      <div className="faint">
                        {e.instructor && <>{e.instructor} · </>}
                        {e.exam?.date ? `Final ${fmtDate(e.exam.date)}${e.exam.start && e.exam.end ? `, ${fmtRange(e.exam.start, e.exam.end)}` : ''}` : 'No final exam date'}
                      </div>
                    </div>
                    <div className="entry-actions">
                      <button className="icon-btn" aria-label={`Edit ${e.code}`} onClick={() => setForm({ entry: structuredClone(e), editing: true })}>
                        <Icon name="edit" />
                      </button>
                      <button className="icon-btn" aria-label={`Delete ${e.code}`} onClick={() => setDel(e.code)}>
                        <Icon name="trash" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {unscheduled.length > 0 && user.schedule.length > 0 && (
            <p className="faint" style={{ fontSize: 12.5 }}>
              Still to add: {unscheduled.join(', ')}
            </p>
          )}
        </Panel>

        {form && (
          <Panel title={form.editing ? `Edit ${form.entry.code}` : 'Add a class section'} className="form-panel">
            <EntryForm
              key={form.entry.code + String(form.editing)}
              initial={form.entry}
              editing={form.editing}
              codes={form.editing ? [form.entry.code] : unscheduled}
              onSave={save}
              onCancel={() => setForm(null)}
            />
          </Panel>
        )}
      </div>

      <Panel
        title="Timetable and finals"
        sub="Themed to match your palette"
        actions={
          <Button icon="download" variant="primary" onClick={download} disabled={!user.schedule.length}>
            Download SVG
          </Button>
        }
        className="svg-panel"
      >
        <div className="svg-wrap">
          <ScheduleSvg ref={svgRef} schedule={user.schedule} program={program} theme={user.theme} name={name} termLabel={currentTermLabel(user.currentTerm)} />
        </div>
      </Panel>

      {del && (
        <ConfirmModal
          title={`Delete ${del} from your schedule?`}
          body="Its section, times and exam date will be removed. The course stays in your current semester."
          cta="Delete"
          danger
          onClose={() => setDel(null)}
          onConfirm={() => {
            update((u) => ({ ...u, schedule: u.schedule.filter((s) => s.code !== del) }));
            toast(`${del} removed from your schedule`, 'info');
          }}
        />
      )}
    </main>
  );
}
