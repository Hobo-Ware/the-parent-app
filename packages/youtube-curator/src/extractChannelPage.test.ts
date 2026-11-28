import { describe, expect, test } from 'bun:test';
import { extractChannelPage } from './extractChannelPage';

const ID = 'UCrNnk0wFBnCS1awGjq_ijGQ';
const IMAGE =
  'https://yt3.googleusercontent.com/ZBcGbfxSEOigEe07nPd5AsSrYRO9NLqyxBZ1rGLtFC4Fr6eUqoL5D97U_aHLN4wO-p66Q7sO0g=s900-c-k-c0x00ffffff-no-rj';

const page = (body: string) =>
  `<!DOCTYPE html><html><head><title>PBS KIDS - YouTube</title></head><body>${body}</body></html>`;

const live = page(
  `<link rel="canonical" href="https://www.youtube.com/channel/${ID}">` +
    '<meta property="og:title" content="PBS KIDS">' +
    `<meta property="og:image" content="${IMAGE}">` +
    `<script>var ytInitialData = {"metadata":{"channelMetadataRenderer":{"externalId":"${ID}"}}};</script>`,
);

describe('youtube-curator: extractChannelPage', () => {
  test('should read the channel id, title, and image from a channel page', () => {
    expect(extractChannelPage(live)).toEqual({
      channelId: ID,
      title: 'PBS KIDS',
      thumbnailUrl: IMAGE,
    });
  });

  test('should fall back to externalId when there is no canonical link', () => {
    const html = page(
      `<meta content="Kids &amp; Family &#39;Fun&#39;" property="og:title">"externalId":"${ID}"`,
    );
    expect(extractChannelPage(html)).toEqual({ channelId: ID, title: "Kids & Family 'Fun'" });
  });

  test('should return null without a channel id or a title', () => {
    expect(extractChannelPage(page('<meta property="og:title" content="PBS KIDS">'))).toBeNull();
    expect(
      extractChannelPage(page(`<link rel="canonical" href="https://www.youtube.com/channel/${ID}">`)),
    ).toBeNull();
    expect(
      extractChannelPage(
        page(
          `<link rel="canonical" href="https://www.youtube.com/channel/${ID}"><meta property="og:title" content="  ">`,
        ),
      ),
    ).toBeNull();
  });

  test('should ignore a canonical link that is not a channel and garbage input', () => {
    const consentWall = page(
      '<link rel="canonical" href="https://consent.youtube.com/m?continue=x"><meta property="og:title" content="Before you continue">',
    );
    expect(extractChannelPage(consentWall)).toBeNull();
    expect(extractChannelPage('')).toBeNull();
    expect(extractChannelPage('{"externalId":"UCnope"}')).toBeNull();
  });
});
