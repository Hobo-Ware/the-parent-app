export type View = 'requests' | 'allowed' | 'packages' | 'pair';

const VIEW_PATHS: Record<View, string> = {
  requests: '/',
  allowed: '/allowed',
  packages: '/packages',
  pair: '/pair',
};

export function viewPath(view: View): string {
  return VIEW_PATHS[view];
}

export function viewFromPath(path: string): View {
  const trimmed = path.length > 1 ? path.replace(/\/+$/, '') : path;
  if (trimmed === VIEW_PATHS.allowed) return 'allowed';
  if (trimmed === VIEW_PATHS.packages) return 'packages';
  if (trimmed === VIEW_PATHS.pair) return 'pair';
  return 'requests';
}
