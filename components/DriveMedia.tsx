// Browser-only embed of a Google Drive video preview. The native resolver uses
// DriveMedia.native.tsx instead; neither opens the TTCL website.
export function DriveMedia({ url, title }: { url: string; title: string }) {
  return <iframe src={url} title={title} allow="autoplay; encrypted-media; fullscreen" allowFullScreen sandbox="allow-scripts allow-same-origin allow-presentation" referrerPolicy="no-referrer" style={{width:"100%",height:"100%",border:0,background:"#060D17"}} />;
}
