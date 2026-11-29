import type { Action } from 'svelte/action';

/** Fades an image in once it has loaded; pairs with `img[data-fade]` in base.css. */
export const fadeIn: Action<HTMLImageElement> = (img) => {
  img.dataset.fade = '';
  const show = () => {
    img.dataset.loaded = '';
  };
  if (img.complete && img.naturalWidth > 0) show();
  img.addEventListener('load', show);
  img.addEventListener('error', show);
  return {
    destroy() {
      img.removeEventListener('load', show);
      img.removeEventListener('error', show);
    },
  };
};
