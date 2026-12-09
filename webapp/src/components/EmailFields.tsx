import { Field } from '../features/jobs/form/Field';

/** To, Subject and Message for an email opened in the user's email app. */
export function EmailFields({
  to,
  subject,
  body,
  onTo,
  onSubject,
  onBody,
}: {
  to: string;
  subject: string;
  body: string;
  onTo: (v: string) => void;
  onSubject: (v: string) => void;
  onBody: (v: string) => void;
}) {
  return (
    <>
      <Field label="To" full hint="Separate addresses with commas">
        <input className="in" value={to} onChange={(e) => onTo(e.target.value)} aria-label="To" />
      </Field>
      <Field label="Subject" full>
        <input className="in" value={subject} onChange={(e) => onSubject(e.target.value)} aria-label="Subject" />
      </Field>
      <Field label="Message" full>
        <textarea className="in" rows={8} value={body} onChange={(e) => onBody(e.target.value)} aria-label="Message" />
      </Field>
    </>
  );
}
