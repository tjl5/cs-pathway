import { useCallback } from 'react';
import { useSignedIn } from './app';
import { canPlace, course, generatePlan, placeCourse, removeCourse, termById } from './planner';
import { useToast } from '../components/ui/Toast';

export function shakeTerm(termId: string) {
  const el = document.querySelector(`[data-term="${termId}"]`);
  if (!el) return;
  el.classList.remove('shake');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('shake');
}

/** Plan mutations with the toasts and checks shared by drag-and-drop and the course card. */
export function usePlanActions() {
  const { derived: d, update, user } = useSignedIn();
  const toast = useToast();

  const place = useCallback(
    (code: string, termId: string) => {
      const chk = canPlace(d, code, termId);
      const term = termById(d, termId)!;
      if (!chk.ok) {
        toast(`Can’t add ${code} to ${term.name}`, 'bad', chk.reasons.join(' · '));
        shakeTerm(termId);
        return false;
      }
      if (d.where.get(code) === termId) return true;
      const { plan, note } = placeCourse(d, code, termId);
      update((u) => ({ ...u, plan }));
      toast(`${code} → ${term.name}`, 'ok', [`${chk.cr}/${chk.cap} credit hours`, note, ...chk.warns].filter(Boolean).join(' · '));
      return true;
    },
    [d, update, toast],
  );

  const remove = useCallback(
    (code: string) => {
      const from = termById(d, d.where.get(code));
      if (!from) return;
      const { plan, restored } = removeCourse(d, code);
      update((u) => ({ ...u, plan }));
      const c = course(d, code);
      toast(
        `Removed ${c.slot ? c.title : code} from ${from.name}`,
        'info',
        restored
          ? `The “${course(d, restored).title}” slot is back in ${from.name}. Pick another one in Choose electives.`
          : c.slot
            ? 'Pick a real elective in Choose electives to fill this spot.'
            : 'It’s back in the course library whenever you need it.',
      );
    },
    [d, update, toast],
  );

  const rebuild = useCallback(() => {
    if (!user.currentTerm) return;
    const plan = generatePlan(d.program, d.passed, d.current, d.failed, user.currentTerm);
    update((u) => ({ ...u, plan }));
    toast('Plan rebuilt from the study plan', 'ok', `${plan.length} terms ahead.`);
  }, [d, update, toast, user.currentTerm]);

  return { place, remove, rebuild };
}
