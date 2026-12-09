import { Icon } from './Icon';
import { Modal } from './Modal';

type Props = {
  title: string;
  what: string;
  note: string;
  /** The delete button's label. */
  go?: string;
  onCancel: () => void;
  onConfirm: () => void;
};

/** "Delete …?" check (the prototype's confirmDel). */
export function ConfirmDelete({ title, what, note, go = 'Delete', onCancel, onConfirm }: Props) {
  return (
    <Modal
      open
      title={title}
      onClose={onCancel}
      className="delm"
      bodyClass="ahb"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onCancel}>
            Keep it
          </button>
          <button type="button" className="btn danger" onClick={onConfirm}>
            {go}
          </button>
        </>
      }
    >
      <div className="rwarn">
        <Icon name="alert" />
        <div>
          <b>{what}</b>
          <span>{note}</span>
        </div>
      </div>
    </Modal>
  );
}
