# Brain loop

Each agent decides with a hybrid model: the numbers shape what they feel, and the AI makes the choice. One call returns a thought, a line of speech and an action.

Thinking cycle (one per agent):

1. **Trigger:** an event, or the 15-minute heartbeat. In a live game, a video's result is such an event for both of them.
2. **Build prompt:** state as feelings, perception, memories, available options.
3. **AI decides:** returns `{ thought, speech, action }`.
4. **World server checks the action is possible**, then routes the three outputs:
    - **Thought:** saved to the thinker's own memory only.
    - **Speech:** passed to the other agent.
    - **Action:** changes the world state.
5. Wait for the next trigger.

The world server is the only path between the agents: it applies actions, passes speech on, and saves each thought only to its thinker's memory.

## Decision model

Numbers such as needs, belief and fatigue become feelings in the prompt ("you're feeling very confident it'll work out"). Persuadability works through this too: it lowers or raises the confidence shown to Mando (see `economy-and-luck.md`, "Belief"). The AI then decides freely. The luck, belief and points systems steer behaviour without scripting it.

## What goes into each prompt

| Section | Mando | Kimi |
| --- | --- | --- |
| Identity | Personality, backstory, how he sees Kimi | Personality, role as guardian angel, how she sees Mando |
| State | Needs as feelings, location, time, money, time until rent | Points balance, time, time until rent |
| Perception | What Kimi just said or did, notes, apartment state | What Mando is doing, his money and follower stats, apartment state |
| Memory | Recent and relevant long-term memories | Recent and relevant long-term memories |
| Options | Only actions possible right now, with how long each takes and what it costs him in coins | Only actions she can afford and perform right now |
| Response | thought, speech, action | thought, speech, action |

## Privacy rules

- Thoughts are never shared between agents. Only speech and actions pass between them, enforced by the world server.
- Mando doesn't know luck exists, and never sees Kimi's points or costs.
- Kimi can see Mando's money and follower stats, but never his thoughts.
- She sees what he looks up and what's on his list of interests, but never his scores or reasons: those are his opinion until he says it (`interests.md`).
- Both of them know how good he is at a hobby by the level's name, never by points. Kimi's reply can say she's cheering him on about one (`cheer`), and that only counts if he hears it (`hobbies.md`).
- What strangers write on the web reaches neither of them. A separate AI call reads it, and Mando sees only the form it fills in, once code has checked it (`interests.md`).

## When they think

- **Immediately:** a big action finishes, the other one speaks to them, a need crosses a threshold, a world event happens (rent day, a windfall or a bill), or Mando arrives home.
- **Heartbeat:** every \~15 minutes while awake and idle or doing small actions.
- **Never:** during big actions or while asleep. In practice, only while idle: any action can't be interrupted, so a thought during one couldn't lead anywhere. Any finished action (not just big ones) triggers thinking, so he decides what's next straight away.
- **Kimi:** she thinks right away when Mando speaks to her, when her own action finishes, when he gets home, finishes a big action or finds something, on rent day, when something happens to him (a windfall or a bill), and when a new week starts. Her heartbeat is every 15 minutes while he can hear her.
- **Kimi while Mando is away:** a slower check every 30 to 60 minutes. This also applies while he's in a big action, since she can't talk to him then. While he sleeps she checks every 2 to 3 hours: nothing changes until he wakes.
- **Kimi after talking:** finishing her own talking action doesn't call her again while he's in the middle of something; he can't answer until he's done.
- **Turn order:** each tick, Mando goes first, then Kimi, so she reacts to what he just did. What she says reaches him on a later tick.
- **Conversation cap:** at most 6 lines of speech in a row (from either of them) before someone has to act or the conversation ends. Any action that isn't talking resets the count; at the cap, talking actions are taken off both lists.

This works out to roughly 100 calls a day and 8 to 9 million tokens a month, about $2 a month on the chosen model.

## Model

The agents run on DeepSeek V4.1 Flash, hosted by a provider outside China with zero data retention (for example DeepInfra, or OpenRouter limited to zero-retention providers), not DeepSeek's own API.

- **Why this model:** one of the cheapest capable models available.
- **Why another host:** the same open-weight model with clearer data handling. This matters once visitors' messages reach the agents.
- **Price:** about $0.20 per million input tokens and $0.60 per million output tokens, roughly $2 a month at the estimated usage.
- **Swappable:** the provider and model are one setting in code, so switching is a one-line change.
- **Prompt order:** stable parts (identity, rules, answer format) first and changing parts (state, memories, the actions possible right now) last, so caching helps where the provider supports it.
- **Prompt file:** `prompts/mando.md` holds the whole prompt. Above the `<!-- CHANGING PART -->` line is sent as written (the system message); below it is a template whose `{{placeholders}}` code fills in each turn (the user message). Placeholders: `day`, `time`, `rent`, `time_until_rent`, `money`, `needs_as_feelings`, `location`, `current_activity`, `perception`, `recent_memories`, `long_term_memories`, `available_actions`. `prompts/kimi.md` works the same way, with `day`, `time`, `rent`, `time_until_rent`, `mando_money`, `follower_count`, `points_left`, `mando_location`, `mando_activity`, `perception`, `apartment_state`, `recent_memories`, `long_term_memories`, `available_actions_with_costs`.
- **Reasoning effort:** start low and raise it only if decisions are poor, since reasoning tokens are billed as output.
