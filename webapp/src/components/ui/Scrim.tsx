type ScrimProps = {
  open: boolean;
  onClick: () => void;
};

/** Dimmed backdrop shared by the drawer and modals. */
export function Scrim({ open, onClick }: ScrimProps) {
  return <div className={open ? 'scrim show' : 'scrim'} onClick={onClick} aria-hidden="true" />;
}
