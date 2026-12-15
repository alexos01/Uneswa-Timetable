// Builds the maskable PWA icons (full-bleed background with the mark inside the safe zone)
// from the adaptive-icon sources in assets/. Run: node scripts/make-pwa-icons.mjs
import sharp from 'sharp';
for(const size of [192, 512]){
  const bg = await sharp('assets/icon-background.png').resize(size, size).toBuffer();
  const fg = await sharp('assets/icon-foreground.png').resize(size, size).toBuffer();
  await sharp(bg).composite([{ input: fg }]).flatten({ background:'#1F3D2E' }).png().toFile(`icons/icon-maskable-${size}.png`);
}
console.log('icons/icon-maskable-192.png, icons/icon-maskable-512.png');
