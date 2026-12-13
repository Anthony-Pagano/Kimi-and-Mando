# Viewer experience

Viewers watch the apartment live in 3D and can see the gap between what each character thinks and says.

- **Live 3D apartment:** a three.js page that only renders the world. It holds no simulation state.
- **Thought bubbles:** clicking one opens a scrollable history of thoughts, speech and actions, so new visitors can catch up.
- **One thing to read at a time:** first what Mando thinks, then what Kimi thinks, then whoever has something to say says it. If he has just said something to her, his line comes before her thought, which is about it. Each of them begins what they chose once their own thought has been read (going out, once he has said his line).
- **Looking back:** a slider along the bottom goes back over the last 24 game hours, to what either of them did and said. The page always opens on now (`../plans/2026-12-12-look-back-design.md`).
- **Scoreboard:** weeks survived and evictions.
- **Weekly climax:** rent day at 12am Monday, a natural weekly post ("Week 4: did Mando make rent?").
- **Visitor interaction (later):** events such as a landlord inspection, power outage or surprise party.
