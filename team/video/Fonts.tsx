import React from 'react';
import { staticFile } from 'remotion';
// The editor copies the site's own font files into video/public before a render.
export const Fonts: React.FC = () => (
  <style>{`@font-face { font-family: 'Bricolage'; src: url('${staticFile('bricolage.woff2')}') format('woff2'); font-weight: 200 800; }
@font-face { font-family: 'Figtree'; src: url('${staticFile('figtree.woff2')}') format('woff2'); font-weight: 300 900; }`}</style>
);
