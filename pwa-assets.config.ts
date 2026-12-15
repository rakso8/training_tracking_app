import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    // Solid backgrounds: iOS shows transparent icon areas as black.
    maskable: { ...minimal2023Preset.maskable, padding: 0, resizeOptions: { background: '#2B338E' } },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: '#2B338E' } },
  },
  images: ['public/icon.svg'],
});
