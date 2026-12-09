import qrcode from 'qrcode-generator';

/** QR code as an inline <svg>, as the prototype's qrSvg (error level M, margin 2, scalable). */
export function QrCode({ text, cell = 4 }: { text: string; cell?: number }) {
  let tag = '';
  try {
    const q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    tag = q.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
  } catch {
    return null;
  }
  const viewBox = /viewBox="([^"]+)"/.exec(tag)?.[1];
  const inner = tag.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  // The markup is generated locally from our own text, not from user HTML.
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      preserveAspectRatio="xMinYMin meet"
      dangerouslySetInnerHTML={{ __html: inner }}
    />
  );
}
