# Premise and world

## Premise

Mando, a laid-back human, must pay rent every week, and only he can earn money. Kimi, his guardian angel, can only persuade him. The person who cares can't act, and the person who can act doesn't care, so the conflict never runs out.

- **Mando:** laid back, believes "it'll work itself out". Dreams of becoming an influencer. He usually starts the day scrolling in bed and tends to drift into unproductive days, but he can be talked into things, especially when rent feels close, when he's in a good mood, or when Kimi makes the task easy.
- **Kimi:** driven guardian angel who doesn't want Mando to ruin his life. She cares about him, not about the money itself.
- **Core mechanic:** persuasion. One AI agent trying to convince another.
- **Why it works:** both characters believe they're right, so viewers can side with either.

The project is also an experiment: does a believable relationship, including resentment, emerge from memory alone?

## World

The apartment has four rooms and runs in real time: one game week is one real week, synced to Sydney time.

- **Rooms:** living area, bedroom, bathroom, kitchen.
- **Key objects:** TV, game controller, phone, bed, fridge, camera setup.
- **Apartment mess:** a property of the world, separate from Mando's personal cleanliness. Dishes pile up.
- **Rent deadline:** 12am Monday, Sydney time, so Sunday night can become a late-night grind. Rent is taken automatically at the deadline. Money left over stays with Mando and can later buy wants: things for the apartment he can use, such as a gaming chair (designed later).
- **Away from home:** shifts, grocery runs and outings for fun (the beach, shopping, the arcade) take Mando out. Kimi stays home and prepares for his return.
- **Fast-forward mode:** runs weeks of game time in minutes, for testing and tuning before launch.

Since Kimi is an angel and doesn't eat or sleep, conflict comes from Mando's choices, not from sharing rooms.

### Clock

The world moves in 5-minute ticks; every action lasts a whole number of ticks. In real time each tick waits 5 real minutes. In fast-forward ticks don't wait at all, so the AI calls set the speed (a whole day in a few minutes).

### Apartment mess

Mess runs from 0 (spotless) to 100 (filthy): messy above 50, filthy above 80. It builds by 0.5 an hour while Mando is awake at home, and meals add to it: eating from the fridge +3, cooking +6, takeout +4. Doing the dishes takes 25 off, a deep clean 60, and Kimi's tidy 30. About one round of dishes a day keeps it steady, just as one shower a day keeps him clean.

### Fridge

Food is counted in meals, up to 12. Eating from the fridge or cooking uses one meal. A grocery run costs 8 coins and fills the fridge. Takeout skips the fridge and costs 15 coins, so being lazy about food costs real money.

### Starting values

A new game starts with 30 coins, 100 followers, 6 meals in the fridge, mess at 20, belief at 60, and Mando at hunger 60, cleanliness 60, energy 90 and boredom 45.
