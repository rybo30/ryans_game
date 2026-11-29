# Game Vision

## One-sentence concept

An original, top-down, 2D open-world sandbox RPG with a retro handheld-era pixel-art feel, set in a fictional modern-day world where prehistoric mutant creatures, human factions, and an autonomous society interact.

## The defining idea

This is not just a creature-collecting RPG with NPCs standing around waiting for the player. It is a persistent-feeling, self-sustaining society simulation that the player can enter and influence.

The world should continue to develop beyond the player's immediate actions. NPCs pursue goals, factions compete, businesses respond to threats, property changes hands, institutions make decisions, and conflicts can emerge without a quest designer manually triggering every event. The player's choices change the conditions and probabilities that shape what happens next.

The game should feel like a world that can, in principle, write its own stories. The player is important because they can intervene—not because the entire world exists for them.

## Player experience

The player explores a continuous world from a top-down perspective. They can:
- Explore towns, neighborhoods, roads, wilderness, and other areas.
- Find, capture, train, breed, collect, battle, and trade original creatures.
- Interact with people, businesses, property, institutions, and factions.
- Take part in the main storyline or ignore it and make their own way.
- Pursue a career and build status, influence, wealth, relationships, and reputation.
- Create consequences that persist in the world, including physical damage and changes in ownership or local power.

The game should support both short play sessions and long-term world development.

## Tone and setting

- Fictional modern-day setting with modest, recognizable technology.
- Retro 2D pixel-art presentation inspired by the readability and charm of classic handheld games.
- Original world, characters, creatures, names, art, writing, and lore.
- Satirical, sometimes dark examination of power, incentives, corruption, inequality, institutional behavior, and unintended consequences.
- The satire should emerge from systems and player choices rather than constant exposition or a single forced moral message.
- Legitimate, cooperative, and constructive paths should remain possible alongside corrupt or criminal paths.

The project may take broad inspiration from familiar genres and eras, but must not copy protected characters, creatures, maps, names, artwork, music, or other distinctive expression from existing franchises.

## World and player model

The intended long-term model is one unified game:
- A player can have a private world for solo play or invited friends.
- Players can join public or community-hosted worlds.
- A private world should be capable of becoming a hosted multiplayer world without being recreated from scratch.
- World data should be persistent, exportable, and backed up.
- Hosts should eventually be able to configure rules and operate their own worlds.

Single-player and multiplayer should share the same game rules and simulation concepts. Their execution environments may differ: a browser can run a local single-player simulation and save locally, while multiplayer requires a server process that coordinates and validates the shared world.

These are architectural goals, not features that need to be implemented in the first prototype.

## Design priorities

1. A fun, responsive, understandable core game.
2. A world that feels coherent and reactive.
3. Creatures that matter outside of battles.
4. NPCs and factions with goals and relationships.
5. Meaningful player freedom and consequences.
6. Persistence and eventual player/community hosting.
7. A development process that can grow the project without repeatedly rebuilding it.

## What success looks like

A player can enter a world, explore, meet people and creatures, make choices, and later return to find that the world has changed for understandable reasons. The player can follow the main story, pursue a career, or simply wander and create their own stories.
