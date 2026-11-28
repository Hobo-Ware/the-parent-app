const SHORTS_PATH = /^(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/(?:@[^/?#]+\/)?shorts(?:[/?#]|$)/i;

export function isYouTubeShorts(input: string): boolean {
  return SHORTS_PATH.test(input.trim());
}
