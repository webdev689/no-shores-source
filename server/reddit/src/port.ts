// What the app asks of Reddit and of its own store, in its own words. Devvit's client answers it on Reddit
// (`app/devvitPort.ts`); the tests answer it with a subreddit held in memory (`subredditForTests.ts`).

import type { Block, Facts } from './law/guide.ts';
import type { FlairSpec, RuleSpec } from './law/words.ts';
import type { Written } from './law/posts.ts';

/** Anything Reddit keeps by an id and shows by a name: a removal reason, a flair, a widget. */
export interface Named {
  readonly id: string;
  readonly name: string;
}

export interface Moderator {
  readonly name: string;
  /** Reddit's moderator permissions: `all`, `posts`, `access`, `flair`, `wiki`, `config` and the rest. */
  readonly permissions: readonly string[];
  /** The moderator's user flair's text here, '' for none. */
  readonly flair: string;
}

/** A post or comment a moderator acts on. */
export interface Item {
  readonly id: string;
  readonly author: string;
  readonly isPost: boolean;
  /** Gone: removed, or deleted by its author. */
  readonly gone: boolean;
  /** A post's title, or the title of the post a comment is in. */
  readonly title: string;
  /** Its address on Reddit. */
  readonly url: string;
}

export interface WikiRead {
  readonly content: string;
  /** The app made its latest revision, so it may write the page again. */
  readonly byApp: boolean;
}

export type WidgetSpec =
  | {
      readonly type: 'button';
      readonly name: string;
      readonly description: string;
      readonly buttons: readonly { readonly text: string; readonly url: string }[];
      readonly color: string;
    }
  | { readonly type: 'post-flair'; readonly name: string; readonly order: readonly string[] }
  | { readonly type: 'textarea'; readonly name: string; readonly text: string };

/** A post as the app writes it: Markdown, or blocks of rich text opening on a picture where Reddit takes one. */
export type Composed =
  | Written
  | {
      readonly title: string;
      readonly blocks: readonly Block[];
      readonly picture: { readonly url: string; readonly caption: string };
    };

export interface PostOptions {
  readonly flairId: string | undefined;
  /** The pinned slot it takes, if any; Reddit keeps four. */
  readonly pin?: 1 | 2 | 3 | 4;
  readonly lock?: boolean;
}

export interface Reddit {
  facts(): Promise<Facts>;
  rules(): Promise<string[]>;
  addRule(rule: RuleSpec): Promise<void>;
  removalReasons(): Promise<Named[]>;
  addRemovalReason(title: string, message: string): Promise<string>;
  flairs(kind: 'post' | 'user'): Promise<Named[]>;
  addFlair(kind: 'post' | 'user', spec: FlairSpec): Promise<string>;
  widgets(): Promise<Named[]>;
  addWidget(spec: WidgetSpec): Promise<string>;
  updateTextWidget(id: string, name: string, text: string): Promise<void>;
  orderWidgets(ids: readonly string[]): Promise<void>;
  wikiPage(page: string): Promise<WikiRead | undefined>;
  /** Writes a page; a page just made gets the settings `listed` asks for, editable by moderators alone. */
  writeWikiPage(page: string, content: string, made: boolean, listed: boolean | undefined): Promise<void>;
  moderators(): Promise<Moderator[]>;
  setUserFlair(username: string, flairId: string): Promise<void>;
  item(id: string): Promise<Item | undefined>;
  /** Posts as the app, distinguished as the moderators'. */
  post(composed: Composed, options: PostOptions): Promise<string>;
  editPost(id: string, composed: Composed): Promise<void>;
  unpin(id: string): Promise<void>;
  setPostFlair(postId: string, flairId: string): Promise<void>;
  /** Replies as the app, distinguished; a reply to a post may be stickied, and locked so it stays the last word. */
  reply(itemId: string, text: string, sticky: boolean): Promise<string>;
  editComment(id: string, text: string): Promise<void>;
  remove(itemId: string): Promise<void>;
  note(username: string, itemId: string, text: string): Promise<void>;
  ban(username: string, days: number, reason: string, message: string): Promise<void>;
  notify(subject: string, body: string): Promise<void>;
}

/** The app's own keys and values, kept by Reddit for this subreddit. */
export interface Store {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
}
