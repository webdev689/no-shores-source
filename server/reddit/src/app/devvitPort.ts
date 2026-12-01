// The app's port answered on Reddit, through Devvit's client and the installation's own Redis. Every call acts in the
// subreddit the request came from; the app posts and replies as its own account, distinguished as the moderators'.

import type { WikiPagePermissionLevel } from '@devvit/web/server';
import { context, media, reddit, redis } from '@devvit/web/server';
import type { T1, T3 } from '@devvit/web/shared';

import type { Facts } from '../law/guide.ts';
import { markdownOf } from '../law/guide.ts';
import type { FlairSpec, RuleSpec } from '../law/words.ts';
import type { Composed, Item, Moderator, Named, PostOptions, Reddit, Store, WidgetSpec } from '../port.ts';
import { richTextOf } from './richText.ts';

/** Reddit's wiki permission for a page only moderators edit. */
const MODS_ONLY = 2 as WikiPagePermissionLevel;

const isPost = (id: string): id is T3 => id.startsWith('t3_');

const REDDIT = 'https://www.reddit.com';

export class DevvitReddit implements Reddit, Store {
  private appUserId: string | undefined;

  private get name() {
    return context.subredditName;
  }

  async facts(): Promise<Facts> {
    const subreddit = await reddit.getCurrentSubreddit();
    const settings = subreddit.settings;
    return {
      wiki: settings.wikiEnabled,
      postFlairs: subreddit.postFlairsEnabled,
      membersPickFlair: subreddit.usersCanAssignPostFlairs,
      media: settings.allowImages && settings.allowVideos,
      spoilers: settings.spoilersEnabled,
      description: !!subreddit.description?.trim(),
      icon: !!settings.communityIcon,
      banner: !!(settings.bannerImage || settings.bannerBackgroundImage),
    };
  }

  async rules() {
    return (await reddit.getRules(this.name)).map((rule) => rule.shortName);
  }

  async addRule(rule: RuleSpec) {
    await reddit.createRule(this.name, {
      shortName: rule.name,
      description: rule.description,
      violationReason: rule.violation,
      kind: 'all',
    });
  }

  async removalReasons() {
    return (await reddit.getSubredditRemovalReasons(this.name)).map((reason) => ({
      id: reason.id,
      name: reason.title,
    }));
  }

  addRemovalReason(title: string, message: string) {
    return reddit.addSubredditRemovalReason(this.name, { title, message });
  }

  async flairs(kind: 'post' | 'user'): Promise<Named[]> {
    const found =
      kind === 'post' ? await reddit.getPostFlairTemplates(this.name) : await reddit.getUserFlairTemplates(this.name);
    return found.map((template) => ({ id: template.id, name: template.text }));
  }

  async addFlair(kind: 'post' | 'user', spec: FlairSpec) {
    const options = {
      subredditName: this.name,
      text: spec.text,
      backgroundColor: spec.background,
      textColor: spec.textColor,
      modOnly: spec.modOnly,
      allowableContent: 'text' as const,
      allowUserEdits: false,
    };
    const made =
      kind === 'post' ? await reddit.createPostFlairTemplate(options) : await reddit.createUserFlairTemplate(options);
    return made.id;
  }

  async widgets() {
    return (await reddit.getWidgets(this.name)).map((widget) => ({ id: widget.id, name: widget.name }));
  }

  async addWidget(spec: WidgetSpec) {
    const subreddit = this.name;
    const shortName = spec.name;
    if (spec.type === 'textarea')
      return (await reddit.addWidget({ type: 'textarea', subreddit, shortName, text: spec.text })).id;
    if (spec.type === 'post-flair') {
      return (
        await reddit.addWidget({ type: 'post-flair', subreddit, shortName, display: 'list', order: [...spec.order] })
      ).id;
    }
    const buttons = spec.buttons.map((button) => ({
      kind: 'text',
      text: button.text,
      url: button.url,
      color: spec.color,
    }));
    return (await reddit.addWidget({ type: 'button', subreddit, shortName, description: spec.description, buttons }))
      .id;
  }

  async updateTextWidget(id: string, name: string, text: string) {
    await reddit.updateWidget({ type: 'textarea', subreddit: this.name, id, shortName: name, text });
  }

  orderWidgets(ids: readonly string[]) {
    return reddit.reorderWidgets(this.name, [...ids]);
  }

  async wikiPage(page: string) {
    let found;
    try {
      found = await reddit.getWikiPage(this.name, page);
    } catch {
      return undefined;
    }
    this.appUserId ??= (await reddit.getAppUser())?.id;
    return { content: found.content, byApp: !!this.appUserId && found.revisionAuthorId === this.appUserId };
  }

  async writeWikiPage(page: string, content: string, made: boolean, listed: boolean | undefined) {
    const reason = 'Written by the No Shores app';
    if (made) await reddit.createWikiPage({ subredditName: this.name, page, content, reason });
    else await reddit.updateWikiPage({ subredditName: this.name, page, content, reason });
    if (made && listed !== undefined) {
      await reddit.updateWikiPageSettings({ subredditName: this.name, page, listed, permLevel: MODS_ONLY });
    }
  }

  async moderators(): Promise<Moderator[]> {
    const found = await reddit.getModerators({ subredditName: this.name }).all();
    return found.map((moderator) => ({
      name: moderator.username,
      permissions: moderator.moderatorInfo.modPermissions,
      flair: moderator.moderatorInfo.authorFlairText ?? '',
    }));
  }

  async setUserFlair(username: string, flairId: string) {
    await reddit.setUserFlair({ subredditName: this.name, username, flairTemplateId: flairId });
  }

  async item(id: string): Promise<Item | undefined> {
    try {
      const found = isPost(id) ? await reddit.getPostById(id) : await reddit.getCommentById(id as T1);
      const post = 'title' in found ? found : await reddit.getPostById(found.postId);
      const author = found.authorName;
      const gone = found.removed || found.spam || author === '[deleted]';
      return { id, author, isPost: isPost(id), gone, title: post.title, url: `${REDDIT}${found.permalink}` };
    } catch {
      return undefined;
    }
  }

  /**
   * A post's body as Reddit takes it: Markdown as it is, or blocks as rich text under a picture Reddit hosts. The
   * picture is uploaded once and its Reddit copy kept; one Reddit cannot fetch leaves the words standing alone.
   */
  private async body(composed: Composed) {
    if ('text' in composed) return { text: composed.text };
    const key = `media:${composed.picture.url}`;
    let mediaUrl = await redis.get(key);
    if (!mediaUrl) {
      try {
        mediaUrl = (await media.upload({ url: composed.picture.url, type: 'image' })).mediaUrl;
        await redis.set(key, mediaUrl);
      } catch (error) {
        console.error('No Shores: the picture was not uploaded', error);
      }
    }
    const picture = mediaUrl ? { mediaUrl, caption: composed.picture.caption } : undefined;
    return { richtext: richTextOf(composed.blocks, picture) };
  }

  /** Submits a post; one with a picture Reddit refuses goes up as its words alone rather than not at all. */
  private async submit(composed: Composed) {
    const base = { subredditName: this.name, title: composed.title, runAs: 'APP' as const };
    try {
      return await reddit.submitPost({ ...base, ...(await this.body(composed)) });
    } catch (error) {
      if ('text' in composed) throw error;
      console.error('No Shores: the post with its picture was refused; posting its words alone', error);
      return reddit.submitPost({ ...base, text: markdownOf(composed.blocks) });
    }
  }

  async post(composed: Composed, options: PostOptions) {
    const made = await this.submit(composed);
    // The post stands once Reddit takes it: a refused flair, pin or lock is logged, never thrown, so the caller keeps
    // the post's id and a later run does not post it twice.
    const dressing: [string, () => Promise<unknown>][] = [
      ['flair', async () => options.flairId && this.setPostFlair(made.id, options.flairId)],
      ['distinguish', () => made.distinguish()],
      ['pin', async () => options.pin && made.sticky(options.pin)],
      ['lock', async () => options.lock && made.lock()],
    ];
    for (const [what, run] of dressing) {
      try {
        await run();
      } catch (error) {
        console.error(`No Shores: the post's ${what} was refused`, error);
      }
    }
    return made.id;
  }

  async editPost(id: string, composed: Composed) {
    await (await reddit.getPostById(id as T3)).edit(await this.body(composed));
  }

  async unpin(id: string) {
    await (await reddit.getPostById(id as T3)).unsticky();
  }

  async setPostFlair(postId: string, flairId: string) {
    await reddit.setPostFlair({ subredditName: this.name, postId: postId as T3, flairTemplateId: flairId });
  }

  async reply(itemId: string, text: string, sticky: boolean) {
    const made = await reddit.submitComment({ id: itemId as T1 | T3, text, runAs: 'APP' });
    await made.distinguish(sticky);
    await made.lock();
    return made.id;
  }

  async editComment(id: string, text: string) {
    await (await reddit.getCommentById(id as T1)).edit({ text });
  }

  async remove(itemId: string) {
    await reddit.remove(itemId as T1 | T3, false);
  }

  async note(username: string, itemId: string, text: string) {
    await reddit.addModNote({
      subreddit: this.name,
      user: username,
      note: text,
      label: 'ABUSE_WARNING',
      redditId: itemId as T1 | T3,
    });
  }

  async ban(username: string, days: number, reason: string, message: string) {
    await reddit.banUser({ subredditName: this.name, username, duration: days, reason, message, note: reason });
  }

  async notify(subject: string, body: string) {
    await reddit.modMail.createModNotification({ subject, bodyMarkdown: body, subredditId: context.subredditId });
  }

  get(key: string) {
    return redis.get(key);
  }

  async set(key: string, value: string) {
    await redis.set(key, value);
  }
}
