import { Icon } from '../../../components/ui/Icon';
import type { JobDraft } from './jobDraft';

type Props = {
  draft: JobDraft;
  change: (patch: Partial<JobDraft>) => void;
};

/** Works description, RAMS, return visit, extra works and notes (the prototype's work card). */
export function JobWorksCard({ draft: d, change }: Props) {
  return (
    <section className="card njc jwork jw2">
      <div className="jw2a">
        <div className="jwh">
          <span>
            {d.type === 'QUOTE'
              ? 'Quoted works description'
              : d.returnVisit
                ? 'Return visit description'
                : 'Works description'}
          </span>
          {d.returnVisit && (
            <button
              type="button"
              className="lnk jwx"
              onClick={() => change({ returnVisit: false, returnVisitDesc: '' })}
            >
              <Icon name="x" />
              Remove return visit
            </button>
          )}
          <div
            className={d.ramsRequired ? 'toggle mini on' : 'toggle mini'}
            role="switch"
            aria-checked={d.ramsRequired}
            tabIndex={0}
            onClick={() => change({ ramsRequired: !d.ramsRequired })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                change({ ramsRequired: !d.ramsRequired });
              }
            }}
          >
            <span className="sw" />
            <span>
              <b>RAMS required</b>
            </span>
          </div>
        </div>

        {d.ramsRequired &&
          (d.ramsSent ? (
            <div className="rok2">
              <Icon name="check" />
              <span>RAMS sent to the client</span>
              <button type="button" className="linkb" onClick={() => change({ ramsSent: false })}>
                Undo
              </button>
            </div>
          ) : (
            <div className="rwarn red big">
              <Icon name="alert" />
              <div>
                <b>RAMS required</b>
                <span>Not sent to the client yet. Engineers must not attend until it has been.</span>
              </div>
              <button type="button" className="btn sm" onClick={() => change({ ramsSent: true })}>
                <Icon name="check" />
                Mark as sent
              </button>
            </div>
          ))}

        {d.returnVisit ? (
          <>
            <textarea
              className="in jwret"
              value={d.returnVisitDesc}
              onChange={(e) => change({ returnVisitDesc: e.target.value })}
              placeholder="What the engineer needs to do on the return visit"
              aria-label="Return visit description"
            />
            <div className="jwh jwo">
              <span>Original works description</span>
              <small>No action needed</small>
            </div>
            <textarea
              className="in jworig"
              value={d.description}
              onChange={(e) => change({ description: e.target.value })}
              aria-label="Original works description"
            />
          </>
        ) : (
          <textarea
            className="in"
            value={d.description}
            onChange={(e) => change({ description: e.target.value })}
            aria-label="Works description"
          />
        )}

        {d.extraWorks && (
          <div className="jwx2">
            <div className="jwh">
              <span>
                <Icon name="alert" />
                Extra works requested by site
              </span>
              <button
                type="button"
                className="lnk jwx"
                onClick={() => change({ extraWorks: false, extraWorksDesc: '', extraWorksBy: '' })}
              >
                <Icon name="x" />
                Remove
              </button>
            </div>
            <input
              className="in"
              value={d.extraWorksBy}
              onChange={(e) => change({ extraWorksBy: e.target.value })}
              placeholder="Who asked, e.g. Sarah Jones, site manager"
              aria-label="Who asked for the extra works"
            />
            <textarea
              className="in"
              value={d.extraWorksDesc}
              onChange={(e) => change({ extraWorksDesc: e.target.value })}
              placeholder="What the site has asked for on top of the original works"
              aria-label="Extra works description"
            />
            <small className="muted">Shows to the engineer in the app and on the job report.</small>
          </div>
        )}

        <div className="jwadd">
          {!d.returnVisit && (
            <button type="button" className="chipb" onClick={() => change({ returnVisit: true })}>
              <Icon name="plus" />
              Return visit
            </button>
          )}
          {!d.extraWorks && (
            <button type="button" className="chipb" onClick={() => change({ extraWorks: true })}>
              <Icon name="plus" />
              Extra works requested by site
            </button>
          )}
        </div>
      </div>

      <div className="jw2b">
        <div className="nf full">
          <div className="nfl">
            <span>Notes for the engineer</span>
            <span className="nfr">
              <small>Shown on the mobile app</small>
            </span>
          </div>
          <div className={d.engineerNoteImportant ? 'nbox imp hasimp' : 'nbox hasimp'}>
            <button
              type="button"
              className={d.engineerNoteImportant ? 'nimp on' : 'nimp'}
              aria-pressed={d.engineerNoteImportant}
              title="Show this at the top of the job on the engineer app"
              onClick={() => change({ engineerNoteImportant: !d.engineerNoteImportant })}
            >
              <Icon name="alert" />
              Important
            </button>
            <textarea
              className="in"
              rows={3}
              value={d.officeNotesForEngineer}
              onChange={(e) => change({ officeNotesForEngineer: e.target.value })}
              placeholder="Add a note for the engineer"
              aria-label="Notes for the engineer"
            />
          </div>
          {d.engineerNoteImportant && (
            <small className="nmeta">
              <b>Shown at the top of the job on the engineer app.</b>
            </small>
          )}
        </div>
        <div className="nf full">
          <div className="nfl">
            <span>Internal notes</span>
            <span className="nfr">
              <small>Office only</small>
            </span>
          </div>
          <div className="nbox">
            <textarea
              className="in"
              rows={3}
              value={d.internalNotes}
              onChange={(e) => change({ internalNotes: e.target.value })}
              placeholder="Add an internal note"
              aria-label="Internal notes"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
