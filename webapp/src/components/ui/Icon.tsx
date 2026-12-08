import { ICON_PATHS, type IconName } from './iconPaths';

type IconProps = {
  name: IconName;
  className?: string;
};

/** Stroked 24x24 icon from the prototype's icon set. Styled by the `.ico` class. */
export function Icon({ name, className }: IconProps) {
  return (
    <svg
      className={className ? `ico ${className}` : 'ico'}
      viewBox="0 0 24 24"
      aria-hidden="true"
      // Path data is a fixed constant from iconPaths.ts, never user input.
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] }}
    />
  );
}

export type { IconName };
