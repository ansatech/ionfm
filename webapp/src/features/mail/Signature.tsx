import { useCurrentUser } from '../../api/auth';

/** The email signature under every message (the prototype's sigHtml). */
/** `name` and `from` default to the signed-in user (a sent email shows its sender's). */
export function Signature({ from, name }: { from: string | null; name?: string }) {
  const { data: user } = useCurrentUser();
  return (
    <div className="sig">
      <img className="siglogo" src="/sig/logo.png" alt="ION Group" />
      <div className="sigt">
        <b>{name ?? user?.name ?? ''}</b>
        <span>ION Group</span>
        <span>
          phone: 0330 043 0316
          <br />
          email: {from ?? user?.email ?? ''}
        </span>
        <span>
          North Mersey Business Centre
          <br />
          Woodward Road, Knowsley, L33 7UY
        </span>
        <a href="https://www.ionfm.co.uk" target="_blank" rel="noreferrer">
          www.ionfm.co.uk
        </a>
        <span className="sigs">
          <img src="/sig/fb.png" alt="Facebook" />
          <img src="/sig/li.png" alt="LinkedIn" />
          <img src="/sig/ig.png" alt="Instagram" />
        </span>
      </div>
      <img className="sigban" src="/sig/banner.png" alt="ION Group accreditations" />
    </div>
  );
}
