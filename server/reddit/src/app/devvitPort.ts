// The app's port answered on Reddit, through Devvit's client and the installation's own Redis. Every call acts in the
// subreddit the request came from; the app posts and replies as its own account, distinguished as the moderators'.

import type { WikiPagePermissionLevel } from '@devvit/web/server';
import { context, reddit, redis } from '@devvit/web/server';
import type { T1, T3 } from '@devvit/web/shared';

import type { Facts, FlairSpec, RuleSpec } from '../law/words.ts';
import type { Written } from '../law/posts.ts';
import type { Item, Moderator, Named, PostOptions, Reddit, Store, WidgetSpec } from '../port.ts';

/** Reddit's wiki permission for a page only moderators edit. */
const MODS_ONLY = 2 as WikiPagePermissionLevel;

const isPost = (id: string): id is T3 => id.startsWith('t3_');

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
    const made =
      spec.type === 'button'
        ? await reddit.addWidget({
            type: 'button',
            subreddit: this.name,
            shortName: spec.name,
            description: spec.description,
            buttons: spec.buttons.map((button) => ({
              kind: 'text',
              text: button.text,
              url: button.url,
              color: spec.color,
            })),
          })
        : await reddit.addWidget({
            type: 'post-flair',
            subreddit: this.name,
            shortName: spec.name,
            display: 'list',
            order: [...spec.order],
          });
    return made.id;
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
      const author = found.authorName;
      const gone = found.removed || found.spam || author === '[deleted]';
      return { id, author, isPost: isPost(id), gone, text: found.body ?? '' };
    } catch {
      return undefined;
    }
  }

  async post(written: Written, options: PostOptions) {
    const made = await reddit.submitPost({
      subredditName: this.name,
      title: written.title,
      text: written.text,
      runAs: 'APP',
    });
    if (options.flairId) await this.setPostFlair(made.id, options.flairId);
    await made.distinguish();
    if (options.pin) await made.sticky(options.pin);
    if (options.lock) await made.lock();
    return made.id;
  }

  async editPost(id: string, text: string) {
    await (await reddit.getPostById(id as T3)).edit({ text });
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
