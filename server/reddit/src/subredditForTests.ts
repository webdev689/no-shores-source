// A subreddit held in memory, answering the app's port as Reddit would, with every write it was asked for kept in
// order so a test can read what the app did.

import type { Facts, FlairSpec, RuleSpec } from './law/words.ts';
import type { Written } from './law/posts.ts';
import type { Item, Moderator, Named, PostOptions, Reddit, Store, WidgetSpec, WikiRead } from './port.ts';

export interface PostHeld {
  id: string;
  title: string;
  text: string;
  flairId: string | undefined;
  pin: number | undefined;
  locked: boolean;
}

export class SubredditForTests implements Reddit, Store {
  heldFacts: Facts = {
    wiki: true,
    postFlairs: true,
    membersPickFlair: true,
    description: false,
    icon: false,
    banner: false,
  };
  ruleNames: string[] = [];
  reasons: Named[] = [];
  postFlairs: Named[] = [];
  userFlairs: Named[] = [];
  widgetList: Named[] = [{ id: 'widget-mods', name: 'Moderators' }];
  widgetOrder: string[] = [];
  wiki = new Map<string, WikiRead>();
  mods: Moderator[] = [{ name: 'owner', permissions: ['all'], flair: '' }];
  userFlairsGiven = new Map<string, string>();
  items = new Map<string, Item>();
  posts = new Map<string, PostHeld>();
  replies: { itemId: string; text: string; sticky: boolean }[] = [];
  notes: string[] = [];
  bans: { username: string; days: number; reason: string; message: string }[] = [];
  notices: string[] = [];
  writes: string[] = [];
  kept = new Map<string, string>();
  private next = 0;

  private id(prefix: string) {
    return `${prefix}${++this.next}`;
  }

  async facts() {
    return this.heldFacts;
  }
  async rules() {
    return [...this.ruleNames];
  }
  async addRule(rule: RuleSpec) {
    this.writes.push(`rule ${rule.name}`);
    this.ruleNames.push(rule.name);
  }
  async removalReasons() {
    return [...this.reasons];
  }
  async addRemovalReason(title: string) {
    this.writes.push(`reason ${title}`);
    const id = this.id('reason');
    this.reasons.push({ id, name: title });
    return id;
  }
  async flairs(kind: 'post' | 'user') {
    return [...(kind === 'post' ? this.postFlairs : this.userFlairs)];
  }
  async addFlair(kind: 'post' | 'user', spec: FlairSpec) {
    this.writes.push(`${kind} flair ${spec.text}`);
    const id = this.id('flair');
    (kind === 'post' ? this.postFlairs : this.userFlairs).push({ id, name: spec.text });
    return id;
  }
  async widgets() {
    return [...this.widgetList];
  }
  async addWidget(spec: WidgetSpec) {
    this.writes.push(`widget ${spec.name}`);
    const id = this.id('widget');
    this.widgetList.push({ id, name: spec.name });
    return id;
  }
  async orderWidgets(ids: readonly string[]) {
    this.widgetOrder = [...ids];
  }
  async wikiPage(page: string) {
    return this.wiki.get(page);
  }
  async writeWikiPage(page: string, content: string) {
    this.writes.push(`wiki ${page}`);
    this.wiki.set(page, { content, byApp: true });
  }
  async moderators() {
    return [...this.mods];
  }
  async setUserFlair(username: string, flairId: string) {
    this.userFlairsGiven.set(username, flairId);
  }
  async item(id: string) {
    return this.items.get(id);
  }
  async post(written: Written, options: PostOptions) {
    const id = this.id('t3_');
    this.writes.push(`post ${written.title}`);
    const held = { id, ...written, flairId: options.flairId, pin: options.pin, locked: !!options.lock };
    this.posts.set(id, held);
    this.items.set(id, { id, author: 'no-shores-app', isPost: true, gone: false, text: written.text });
    return id;
  }
  async editPost(id: string, text: string) {
    this.writes.push(`edit ${id}`);
    this.posts.get(id)!.text = text;
    this.items.set(id, { ...this.items.get(id)!, text });
  }
  async unpin(id: string) {
    this.posts.get(id)!.pin = undefined;
  }
  async setPostFlair(postId: string, flairId: string) {
    this.writes.push(`flair ${postId} ${flairId}`);
  }
  async reply(itemId: string, text: string, sticky: boolean) {
    this.replies.push({ itemId, text, sticky });
  }
  async remove(itemId: string) {
    this.writes.push(`remove ${itemId}`);
    this.items.set(itemId, { ...this.items.get(itemId)!, gone: true });
  }
  async note(username: string, _itemId: string, text: string) {
    this.notes.push(`${username}: ${text}`);
  }
  async ban(username: string, days: number, reason: string, message: string) {
    this.bans.push({ username, days, reason, message });
  }
  async notify(subject: string) {
    this.notices.push(subject);
  }
  async get(key: string) {
    return this.kept.get(key);
  }
  async set(key: string, value: string) {
    this.kept.set(key, value);
  }

  /** A member's post or comment, as a moderator would find it. */
  addItem(id: string, author: string, isPost = true) {
    this.items.set(id, { id, author, isPost, gone: false, text: 'words' });
  }
}
