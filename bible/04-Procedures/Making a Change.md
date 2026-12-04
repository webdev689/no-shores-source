---
type: procedure
---
# Making a Change

1. **Branch** from an up-to-date `main` ([[Branches and Merging]]).
2. **Make one change.** If it grows past a few days of work, split it, or merge the finished part switched off. A
   file it grows that sits within about 20 lines of its cap ([[Small Files]]: 600 lines, 800 for a test file) is split
   first, in its own commit, and the hand-off lists the source files that close to it.
3. **Test the behaviour** you added or changed ([[Testing]]).
4. **Update the note** of every system whose behaviour changed, or write one ([[Writing Notes]]).
5. **Run `cargo xtask repo` and the tests of what changed** until they pass, after the last edit (`npm ci` once
   first): `node --test` on each TypeScript test of what changed, and `cargo test -p` on each crate changed, after a
   wire change on every crate that `cargo tree -i` lists for the changed crate; `npm run -s types` and
   `npx eslint <file>` on each script changed; and on each crate changed
   `cargo clippy -q -p <crate> --all-targets -- -D warnings`, which the push guard does not run. In a cloud session the
   kit's pre-push hook then runs the quick checks on what the push changes (the types, ESLint, `cargo check`) and
   refuses the push at the first that fails ([[Toolkit]], "Push guard"); on the owner's computer, and in a commit
   never pushed, nothing runs them but this step. CI runs the whole `cargo xtask check` on the pull request
   ([[CI Is the Check Before a Merge]]).
6. **Open a pull request.** Its description says what changed, why, and how it was tested. History goes here, not
   in the code or the bible. A change a player would notice carries `## Patch notes: <title>`, a list in plain words,
   which the desktop app's launcher shows once it merges ([[Desktop App]], "The launcher"). When the branch takes on
   more asks, or a design is reversed, rewrite the title and description against `git diff origin/main...HEAD`: every
   test, file and number they name exists on the head.
7. **Ask the owner**, then merge with a merge commit once CI is green on the branch's latest commit, and delete the
   branch ([[Branches and Merging]]). Every merge into `main` and every deploy waits for the owner's yes, every time
   ([[Review by the Owner and Claude]], [[Ask Before Deploying]]). A merge deploys the page, the website, the accounts,
   the rooms, the Discord bot and the Reddit app, and releases the desktop app, each as [[Checks]] says, so its yes
   covers them ([[The Rooms Deploy When Their Code Changes]], [[The Discord Bot Deploys on Each Merge]],
   [[The Reddit App Updates on Each Merge]], [[The Desktop App Releases With Each Merge That Changes It]]).

## Done means

- `cargo xtask check` passes in CI on the branch's head.
- Every behaviour change has a test and an up-to-date note.
- Nothing in the change invents game design: design comes from the owner ([[The Owner Sets the Vision]]).
