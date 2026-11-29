/** Fades an image in once it has loaded; pairs with `img[data-fade]` in base.css. Use as a ref. */
export function fadeIn(img: HTMLImageElement): void {
  img.dataset.fade = '';
  const show = () => {
    img.dataset.loaded = '';
  };
  img.addEventListener('load', show, { once: true });
  img.addEventListener('error', show, { once: true });
}
