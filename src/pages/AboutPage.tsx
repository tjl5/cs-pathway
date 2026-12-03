import { usePageTitle } from '../lib/app';
import { ComingSoon, Panel } from '../components/ui/primitives';
import { Icon, type IconName } from '../components/ui/Icon';

const COMING: [string, string, IconName][] = [
  ['Transcript import', 'Upload once, details extracted, document discarded, updated each new semester.', 'upload'],
  ['SIS schedule import', 'Upload a screenshot of your registration and your timetable and finals fill in automatically.', 'calendar'],
  ['Cross-device sync and real accounts', 'Sign in anywhere and pick up where you left off.', 'sync'],
  ['More universities and majors', 'More programs as outlines come in.', 'school'],
  ['University request counts', 'See how many students asked for your university.', 'chart'],
  ['Study timer', 'A focus timer with clean, minimal layouts.', 'timer'],
  ['Task planner', 'Plan your tasks around your classes.', 'tasks'],
];

const ROADMAP = [
  'Full integration with university databases (registration, transcripts, schedules).',
  'A published mobile and desktop app.',
  'An intelligent task planner that schedules tasks around your classes, with Google Calendar and other calendar integrations.',
  'AI task suggestions based on what you like, what you do and your key responsibilities.',
  'Canvas / Blackboard integration to see every deadline and assignment in one place, with smart reminders for everything.',
  'University profiles and leaderboards: show progress such as study and work time, ranked within your university and across universities.',
  'A light social layer: post and discover events inside and outside your university, join clubs, connect with other students.',
  'A focus timer with clean minimal layouts and app blocking, plus student-made mini games to play during breaks.',
  'Smart notes (great on iPad) that keep your notes and course slides together to make studying easier.',
  'Multi-university, regional and then global support, with deep customization and user control throughout.',
];

export function AboutPage() {
  usePageTitle('About');
  return (
    <main className="page about" id="main">
      <div className="page-head">
        <div>
          <h1>About CS Pathway</h1>
          <p>Made for busy students, by busy students. This is v0.1: everything runs in your browser.</p>
        </div>
      </div>

      <div className="about-grid">
        <Panel title="About me" className="about-me">
          <div className="me-card">
            <span className="avatar lg">A</span>
            <div>
              <b>Created and deployed by Alhasan Ali</b>
              <p className="muted">3rd-year Computer Science student at the University of Bahrain</p>
            </div>
          </div>
          <div className="social">
            <a className="btn" href="https://instagram.com/notlinguid" target="_blank" rel="noopener noreferrer">
              <Icon name="instagram" /> Instagram
            </a>
            <a className="btn" href="https://linkedin.com/in/alhasanali" target="_blank" rel="noopener noreferrer">
              <Icon name="linkedin" /> LinkedIn
            </a>
          </div>
        </Panel>

        <Panel title="More coming up" className="more">
          <div className="more-area">
            <Icon name="sparkle" size={22} />
            <p className="muted">More coming up. This space is saved for what’s next.</p>
          </div>
        </Panel>
      </div>

      <h2 className="about-h">Coming soon</h2>
      <p className="muted about-p">These features are greyed out in this version.</p>
      <div className="coming-grid">
        {COMING.map(([n, d, i]) => (
          <ComingSoon key={n} name={n} description={d} icon={i} />
        ))}
      </div>

      <h2 className="about-h">The roadmap</h2>
      <p className="muted about-p">The big picture, one step at a time.</p>
      <ol className="glass roadmap">
        {ROADMAP.map((r, i) => (
          <li key={i}>
            <span className="num">{i + 1}</span>
            <span>{r}</span>
          </li>
        ))}
      </ol>
    </main>
  );
}
