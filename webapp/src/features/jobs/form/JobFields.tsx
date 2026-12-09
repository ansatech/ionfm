import { Dropdown, type DropdownOption } from '../../../components/ui/Dropdown';
import { Icon } from '../../../components/ui/Icon';
import { JOB_TYPES, priorityLabel } from '../jobMeta';
import { PRIORITY_SLA, localDate, localTime, timesWith } from '../jobTiming';
import { Field } from './Field';
import { CATEGORY_GROUPS, type FormJobType } from './jobFormMeta';

const CATEGORY_OPTIONS: DropdownOption[] = CATEGORY_GROUPS.flatMap(([group, list]) =>
  list.map((c, i) => ({ value: c, label: c, group: i === 0 ? group : undefined })),
);

const TYPE_ORDER: FormJobType[] = ['CALL', 'SERVICE', 'PROJECT', 'INSTALL'];

export function TypeField({
  value,
  onChange,
  label = 'Job type',
}: {
  value: FormJobType;
  onChange: (t: FormJobType) => void;
  label?: string;
}) {
  return (
    <Field label={label}>
      <div className="tseg" role="radiogroup" aria-label={label}>
        {TYPE_ORDER.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={value === t}
            className={value === t ? 'on' : undefined}
            onClick={() => onChange(t)}
          >
            {JOB_TYPES[t].label}
          </button>
        ))}
      </div>
    </Field>
  );
}

export function CategoryField({
  value,
  onChange,
  missing,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  missing?: boolean;
}) {
  // Keep categories that aren't in the list (older jobs) so they still show and can be removed.
  const extra = value.filter((v) => !CATEGORY_OPTIONS.some((o) => o.value === v));
  const options = extra.length
    ? [...extra.map((v, i) => ({ value: v, label: v, group: i === 0 ? 'Other' : undefined })), ...CATEGORY_OPTIONS]
    : CATEGORY_OPTIONS;
  return (
    <Field label="Category" req hint="More than one if needed" missing={missing}>
      <Dropdown
        multi
        value={value}
        onChange={onChange}
        options={options}
        placeholder="Choose one or more"
        search
        ariaLabel="Category"
      />
    </Field>
  );
}

export function PriorityButtons({ value, onChange }: { value: number; onChange: (p: number) => void }) {
  return (
    <div className="pseg big p7" role="radiogroup" aria-label="Priority">
      {[1, 2, 3, 4, 5, 6, 7].map((p) => (
        <button
          key={p}
          type="button"
          role="radio"
          aria-checked={value === p}
          className={value === p ? 'on' : undefined}
          onClick={() => onChange(p)}
        >
          <span className={`prb p${p}`}>{priorityLabel(p)}</span>
          <small>{PRIORITY_SLA[p]}</small>
        </button>
      ))}
    </div>
  );
}

type TargetProps = {
  type: FormJobType;
  priority: number;
  /** ISO timestamp, or null when there is no target. */
  target: string | null;
  onTarget: (iso: string) => void;
  /** Planned call-outs: whether a target is set at all. */
  planTarget: boolean;
  onPlanTarget: (on: boolean) => void;
  hint: string;
};

/** Target date and time, with the Planned tick box (the prototype's dp + ttime row). */
export function TargetField({ type, priority, target, onTarget, planTarget, onPlanTarget, hint }: TargetProps) {
  const planned = priority === 7 && type === 'CALL';
  const off = planned && !planTarget;
  const d = target ? new Date(target) : null;
  const date = d ? localDate(d) : '';
  const time = d ? localTime(d) : '17:00';
  const set = (nextDate: string, nextTime: string) => {
    if (nextDate) onTarget(new Date(`${nextDate}T${nextTime}:00`).toISOString());
  };
  const label = type === 'SERVICE' ? 'Service due' : type === 'CALL' ? 'Target date' : 'Target completion date';

  return (
    <Field label={label} hint={planned ? undefined : hint}>
      {planned && (
        <>
          <label className={planTarget ? 'ecv pltick on' : 'ecv pltick'}>
            <input type="checkbox" checked={planTarget} onChange={(e) => onPlanTarget(e.target.checked)} />
            <span className="bx">
              <Icon name="check" />
            </span>
            Set a target date
          </label>
          <small className="plhint">
            {planTarget ? 'Planned work, target date set' : 'Planned work has no target date unless you set one'}
          </small>
        </>
      )}
      <div className={off ? 'dtrow dis' : 'dtrow'}>
        <input
          type="date"
          className="in"
          value={date}
          disabled={off}
          aria-label={label}
          onChange={(e) => set(e.target.value, time)}
        />
        <Dropdown
          className="tsel"
          value={time}
          onChange={(t) => set(date, t)}
          options={timesWith(time).map((t) => ({ value: t, label: t }))}
          ariaLabel="Target time"
        />
      </div>
    </Field>
  );
}

export function RamsField({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="nf ramsf">
      <div className="nfl">
        <span>RAMS</span>
        <small>Booking will ask if they&apos;ve been sent</small>
      </div>
      <div
        className={value ? 'toggle on' : 'toggle'}
        role="switch"
        aria-checked={value}
        aria-label="RAMS required before attendance"
        tabIndex={0}
        onClick={() => onChange(!value)}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            onChange(!value);
          }
        }}
      >
        <span className="sw" />
        <span>
          <b>Required before attendance</b>
        </span>
      </div>
    </div>
  );
}

export function EngineerNotesField({
  value,
  onChange,
  important,
  onImportant,
}: {
  value: string;
  onChange: (v: string) => void;
  important: boolean;
  onImportant: (v: boolean) => void;
}) {
  return (
    <Field label="Notes for the engineer" full hint="Shown on the mobile app">
      <div className={important ? 'nbox hasimp imp' : 'nbox hasimp'}>
        <button
          type="button"
          className={important ? 'nimp on' : 'nimp'}
          aria-pressed={important}
          title="Show this at the top of the job on the engineer app"
          onClick={() => onImportant(!important)}
        >
          <Icon name="alert" />
          Important
        </button>
        <textarea
          className="in"
          rows={2}
          value={value}
          aria-label="Notes for the engineer"
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      {important && (
        <small className="nmeta">
          <b>Shown at the top of the job on the job page and engineer app.</b>
        </small>
      )}
    </Field>
  );
}

export function InternalNotesField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Field label="Internal notes" full hint="Office staff only. Never shown to engineers or clients">
      <textarea
        className="in internal"
        rows={2}
        value={value}
        aria-label="Internal notes"
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}
