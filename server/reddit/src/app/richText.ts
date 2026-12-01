// The app's blocks as Reddit's rich text, the one way a post can open on a picture: Reddit's Markdown takes none.

import type { ParagraphContext } from '@devvit/shared-types/richtext/contexts.js';
import { RichTextBuilder } from '@devvit/shared-types/richtext/RichTextBuilder.js';

import type { Block, Span } from '../law/guide.ts';

/** A picture Reddit hosts, with the words under it. */
export interface Hosted {
  readonly mediaUrl: string;
  readonly caption: string;
}

function spans(paragraph: ParagraphContext, line: readonly Span[]) {
  for (const span of line) {
    if (typeof span === 'string') paragraph.text({ text: span });
    else paragraph.link({ text: span.text, url: span.url });
  }
}

export function richTextOf(blocks: readonly Block[], picture: Hosted | undefined): RichTextBuilder {
  const builder = new RichTextBuilder();
  if (picture) builder.image({ mediaUrl: picture.mediaUrl, caption: picture.caption });
  for (const block of blocks) {
    if ('heading' in block) builder.heading({ level: 2 }, (heading) => heading.rawText(block.heading));
    else if ('paragraph' in block) builder.paragraph((paragraph) => spans(paragraph, block.paragraph));
    else
      builder.list({ ordered: false }, (list) => {
        for (const line of block.list) list.item((item) => item.paragraph((paragraph) => spans(paragraph, line)));
      });
  }
  return builder;
}
