---
type: decision
date: 2026-11-30
status: in force
---
# Mission 1 Plays in the Test Room Before It Ships Live

Having watched the introduction with its new score, the owner wrote:

> "I love it, let's do a comprehensive audit on everything before we decide to deploy this. When we do deploy, I want
> this going straight to the test room before we ship it live"

Asked what a developer should be able to start from the Test Room for mission 1, with players seeing none of it until
the owner says to ship it live (the whole mission from the start, as a new player would; or its parts on their own, the
introduction alone or the caves and Bailiff Hask as a test run; or both), the owner chose:

> "Both"

## What it settles

- **Mission 1 is audited in full before it is deployed.**
- **Deployed, it goes to the Test Room first** ([[Developers Launch Activities From a Test Room, in Max Gear]]):
  players see none of it, no story quest, no call from Kerra, no tile, no cave mouth and no caves, until the owner says
  to ship it live.
- **From the Test Room a developer starts the whole mission**, as a new player would: Kerra comes in Overlook, her talk
  leads into the introduction, then the Downs, the caves, Bailiff Hask, and back to her with Thule's orders.
- **And each part on its own**: the introduction alone, or the caves and Bailiff Hask as a test run.

How it works: [[Activities]], "Test runs"; [[Quests]], "The story beside the road"; [[Server]];
[[Mission 1 as Claude Builds It]]. Shipping it live is setting `"live": true` on the mission in
content/quests/missions.json.
