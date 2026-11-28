import { z } from 'zod';

const OEmbedSchema = z.object({
  title: z.string().trim().min(1),
  author_name: z.string().trim().min(1).optional().catch(undefined),
  thumbnail_url: z.string().optional().catch(undefined),
});

export interface OEmbedInfo {
  readonly title: string;
  readonly channelTitle?: string;
  readonly thumbnailUrl?: string;
}

export function parseOEmbed(json: unknown): OEmbedInfo | null {
  const parsed = OEmbedSchema.safeParse(json);
  if (!parsed.success) return null;
  const { title, author_name, thumbnail_url } = parsed.data;
  return {
    title,
    ...(author_name ? { channelTitle: author_name } : {}),
    ...(thumbnail_url ? { thumbnailUrl: thumbnail_url } : {}),
  };
}
