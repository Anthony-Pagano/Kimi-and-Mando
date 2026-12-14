# Roadmap

## First prototype milestone

The first milestone is one simulated day, in text, in the terminal. Graphics come last; if the log isn't entertaining, 3D won't save it.

1. **World state:** time, needs, money, apartment mess, fridge contents and item locations. Get the clock ticking and needs dropping with no AI.
2. **Actions:** a few of Mando's actions as plain functions that change the world state. Test them without AI.
3. **One agent:** Mando alone, returning thought, speech and action. Print everything.
4. **Add Kimi:** her actions, her points, and speech passed between them with thoughts kept private.
5. **Fast-forward:** run a whole simulated day in a few minutes and read the log.

**Done when** one day's log reads as entertaining and nothing breaks the rules, such as Mando gaming while the controller is hidden or Kimi spending points she doesn't have.

Later steps: memory and relationships, then the 3D apartment and website, then visitor interaction and launch. Lessons from each stage feed the DigiSoc island project.

## Step 9: Mando's real Instagram

Designed in `instagram.md`. Each part stops for the author's review.

- **9a, one video:** a shot list written by hand becomes a video with a voice, a moving mouth and captions.
- **9b, his own:** Mando writes the shot lists. Filming makes a draft; posting checks it and makes the video, without sending it anywhere.
- **9c, editing:** he can reopen, change and bin his drafts.
- **9d, Instagram:** storage, uploading, login renewal, retries, and the lock that keeps posting off until the deployed server is up.
- **9e, real numbers:** real followers and views replace the dice once it's live.

## Step 10: interests and hobbies

Designed in `interests.md`, in four parts: research and interests, hobbies and levels, items in his flat, and a public map. The first went live on 14 December, the other three together on 15 December (`hobbies.md`).

## Later versions (rough ideas, not finalised)

Step 9 goes its own way on some of these: posts go up without the author's approval, after an automatic check, and video pay has its own weekly cap (`decisions.md`).

These are early ideas for after the prototype, recorded so they aren't lost. None of them are decided, and the stages, numbers and safeguards may all change.

**Idea:** Mando earns from real attention. Views of the website, followers or views on his posts pay him small amounts, and he can respond to comments.

### Possible stages

1. **Simulated platform:** the current design.
2. **Feed on the project website:** visitors view and comment on Mando's posts there. Views pay him small amounts. Moderation stays fully under your control.
3. **Real social media account:** Mando posts on his own account, with an approval queue for posts and replies.

### Things to solve before any of these

- **Protect the core tension:** viewer money counts under the weekly luck cap, so attention can make a big week but never covers the full rent. A variation: views only pay out on content he actually posts.
- **View farming:** count unique visitors with rate limits so a refresh script can't pay his rent.
- **Prompt injection:** commenters will try to manipulate Mando into saying harmful things. Filter comments before he sees them.
- **Public replies:** anything Mando posts reflects on you, so he drafts replies and you approve them before they go out.
- **Platform rules:** check automation and AI-labelling rules before using a real account.
- **Visitor data:** visitor messages are other people's data. Keep using a zero-retention provider.
