export type View = 'requests' | 'allowed' | 'packages' | 'pair';

const VIEW_SEGMENTS: Record<View, string> = {
  requests: '',
  allowed: 'allowed',
  packages: 'packages',
  pair: 'pair',
};

function withTrailingSlash(base: string): string {
  return base.endsWith('/') ? base : `${base}/`;
}

export function viewPath(view: View, base = '/'): string {
  return `${withTrailingSlash(base)}${VIEW_SEGMENTS[view]}`;
}

export function viewFromPath(path: string, base = '/'): View {
  const root = withTrailingSlash(base);
  const rest = path.startsWith(root) ? path.slice(root.length) : '';
  const segment = rest.replace(/\/+$/, '');
  if (segment === VIEW_SEGMENTS.allowed) return 'allowed';
  if (segment === VIEW_SEGMENTS.packages) return 'packages';
  if (segment === VIEW_SEGMENTS.pair) return 'pair';
  return 'requests';
}
