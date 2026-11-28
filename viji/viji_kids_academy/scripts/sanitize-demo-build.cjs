const fs = require('fs');
const path = require('path');

const outputDirectory = path.resolve(__dirname, '../dist');
const originalBrandAssets = [
  'favicon.svg',
  'logo.png',
  'vka-logo.png',
  'images/logo.jpg',
  'images/logo.webp',
  'downloads/jolly_phonics_decodable_stories_groups_1_to_7.pdf',
];

for (const asset of originalBrandAssets) {
  const assetPath = path.join(outputDirectory, asset);
  if (fs.existsSync(assetPath)) {
    fs.unlinkSync(assetPath);
  }
}
