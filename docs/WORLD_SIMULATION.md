# World Simulation

## Purpose

The world simulation is the system that makes the game feel like an autonomous society rather than a collection of static NPCs and scripted quests.

It should create believable chains of cause and effect. NPCs and organizations pursue goals under constraints. Their choices change the world, and those changes become inputs to later decisions. The player can alter those conditions through action.

This is a long-term design goal. The first playable prototype should not attempt to simulate an entire society.

## Core principle: incentives, state, and probabilities

NPC behavior should be driven primarily by ordinary game logic:
- Current state and circumstances.
- Goals and needs.
- Personality traits and risk tolerance.
- Resources, wealth, and available options.
- Relationships, loyalties, and rivalries.
- Faction interests and institutional pressures.
- Perceived risk, possible reward, and likely consequences.
- Recent events and the NPC's knowledge of them.

A decision can be represented as a set of possible actions with scores or probabilities. The simulation evaluates the context, chooses an action, and records the result. Player actions modify the state and therefore influence future decisions.

The game should not rely on a separate language-model call for every NPC. Use deterministic rules, utility scores, weighted probabilities, state machines, and event-driven logic. This is easier to test, cheaper to run, and more predictable.

## Example feedback loop

A possible chain:

1. A gang needs money and pressures a business for protection payments.
2. The business owner weighs payment, refusal, relocation, private protection, and reporting the gang.
3. The gang's response depends on its resources, leadership, rivals, and perceived risk.
4. Police decide whether and how to intervene based on evidence, staffing, loyalties, corruption, fear, incentives, and political pressure.
5. Politicians respond to public reaction, donors, alliances, elections, and opportunities.
6. If violence damages property, business operations and property values change.
7. Owners, investors, politicians, gangs, and residents respond to those changed conditions.
8. The resulting changes affect future decisions and may create new conflicts or opportunities.

The player may intervene at any point: protect the business, join the gang, investigate the crime, accept a bribe, expose corruption, buy property, or pursue another option. Each action changes the world state and future possibilities.

## Simulation entities

Over time, the simulation may model:
- Individual NPCs and their relationships.
- Gangs and other factions.
- Police departments and individual officers.
- Political offices, candidates, and administrations.
- Businesses, owners, employees, and customers.
- Properties, buildings, and neighborhoods.
- Creature populations, ownership, breeding, and ecology.
- Players and their relationships with the world.

Do not implement all of these at once. Add a system when gameplay needs it and when its inputs and outputs can be clearly defined.

## NPC decision model

A useful conceptual NPC record may include:
- Stable ID and identity.
- Occupation, faction, and role.
- Personality traits and priorities.
- Needs, goals, and current plan.
- Wealth, income, assets, and obligations.
- Relationships and reputation.
- Health and relevant abilities.
- Location, schedule, and current activity.
- Knowledge of relevant events.
- Decision history needed for debugging or gameplay.

Not every NPC needs every field at the beginning. Start with the smallest model that supports the current feature.

A decision system should:
1. Identify relevant circumstances.
2. Generate a small set of plausible actions.
3. Score actions using goals, traits, resources, relationships, risks, and rewards.
4. Select an action using a controlled random process where appropriate.
5. Apply the state changes.
6. Record a meaningful event.

## Randomness and reproducibility

Use a seeded random-number generator for simulation decisions. A seed allows a test or bug to be reproduced. Randomness should create variation, not make outcomes inexplicable.

Prefer probabilities influenced by visible factors over arbitrary coin flips. For example, an officer's likelihood of accepting a bribe might depend on the offered amount, salary, greed, fear, loyalty, ambition, detection risk, and pressure from superiors.

Players should be able to understand important outcomes after the fact, even if they cannot predict every NPC decision.

## Time and performance

Do not simulate every NPC every frame. The game should use a suitable mix of:
- Real-time updates for nearby actors and immediate gameplay.
- Scheduled or discrete simulation ticks for broader world activity.
- Event-driven processing when something important changes.
- Catch-up calculations when a world has been offline.

The simulation should be designed so that inactive distant areas do not consume unnecessary processing. The world time rate and offline progression rules remain to be decided.

## Event history and observability

Maintain a world event history for important actions and state changes. This is useful both for player-facing history and for development/debugging.

An event should ideally record:
- What happened.
- When it happened in world time.
- Which entities were involved.
- Where it happened.
- The important cause or factors, where appropriate.
- What state changed as a result.

Example: "Business owner refused a protection demand; gang intimidation risk increased; police investigation opened after a witness report."

Avoid logging every trivial movement. Record meaningful events that help explain how the world changed.

## Simulation boundaries

Keep simulation rules separate from rendering and user interface code. The same core rules should be reusable by a local single-player runtime and, later, a multiplayer server.

In multiplayer, the server must be authoritative for shared world state and important decisions. A browser client should not be trusted to decide outcomes that affect other players.

## Development sequence

A sensible long-term sequence is:
1. A small deterministic world state and a single NPC.
2. NPC goals and a simple decision loop.
3. Relationships and reputation.
4. A small business/faction interaction.
5. Event history and reproducible simulation tests.
6. A limited economic or property feedback loop.
7. Additional institutions and factions.
8. More advanced time progression and offline catch-up.

Each stage should be playable or testable before adding the next.
