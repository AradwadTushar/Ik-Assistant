import fs from 'fs';
import path from 'path';

const uiIcons = [
  'food_icon.png', 'fragment_icon.png', 'golden_path_icon.png', 'insights_icon.png',
  'insignia_icon.png', 'iron_icon.png', 'king_of_the_hill_icon.png', 'magic_icon.png',
  'mysterium_icon.png', 'range_icon.png', 'redeem_icon.png', 'sailing_icon.png',
  'stone_icon.png', 'theia_s_roulette_icon.png', 'wood_icon.png',
];

fs.mkdirSync('public/images/icons', { recursive: true });
for (const f of uiIcons) {
  const src = path.join('public/images/immortals', f);
  const dst = path.join('public/images/icons', f);
  if (fs.existsSync(src)) {
    fs.renameSync(src, dst);
  }
}
console.log('Remaining immortal portraits:', fs.readdirSync('public/images/immortals').length);
console.log('Game UI icons:', fs.readdirSync('public/images/icons').length);
