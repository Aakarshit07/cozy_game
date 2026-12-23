# Characters

The brief for the `character-builder` agent. There are two characters to choose from, one female and one male. Either can wear any clothes.

## What the references are for

| Take from the picture | Leave out |
|---|---|
| Face, hair, clothes, and how the layers sit on each other | Black outlines, flat colours, hard shadow edges, sharp highlights |

The game keeps its own look: soft painted colour, cloth with visible weave, gentle light, rounded shapes. A character must look at home beside the cottage, the cat and the garden. Build from the references by eye. Do not put the pictures, or textures traced from them, in this repository.

## Female character

Reference: [picture](https://i.pinimg.com/736x/01/f8/fd/01f8fd15a396b327d11cafb1335a202a.jpg), Fern from *Frieren*.

| Part | What to build |
|---|---|
| Hair | Very long and straight, past the chest. Blunt fringe with a few thin gaps. Two long front locks, the rest down the back. Deep purple |
| Face | Soft and round, full cheeks, small chin, tiny nose, small quiet mouth |
| Eyes | Large, violet, darker at the top, pale pupil, thick upper lashes |
| Brows | Thin, and able to slant |
| Collar | High, white, gathered in soft pleats |
| Dress | Long, dark navy, open neckline over the collar, double line of pale stitching, small dark button |
| Not in the picture | The skirt's length and the shoes. Suggest something that suits, and show it to the owner |

## Male character

Reference: [picture](https://static.wikia.nocookie.net/frieren/images/4/45/Stark_anime_profile.png/revision/latest?cb=20230807091552), Stark from *Frieren*.

| Part | What to build |
|---|---|
| Hair | Short, messy, pointed locks falling over the forehead. Warm red, dark at the crown |
| Face | Slightly longer, defined jaw, friendly, small smile |
| Eyes | Amber brown, a little narrower than hers |
| Jacket | Open, brick red, pale wide collar, cuffs rolled up wide and pale inside |
| Top | Fitted, black, high collar, a row of pale knotted fastenings |
| Sash | Wide, cream, wrapped at the waist, one end hanging at his left hip |
| Strap | Dark leather across the chest with a buckle |
| Arms | Cream wraps on both forearms, one dark fingerless glove |
| Trousers | Loose, charcoal, gathered into the boots |
| Boots | Tall, dark brown, laced up the front |

## Personality

The characters should give the same feeling as they do in the anime. A player should know who is who from the way they stand, even from behind.

| | Female | Male |
|---|---|---|
| In short | Cute, caring, easily annoyed | Innocent, a bit immature, never sure what he did wrong |
| Mood | Changes quickly, and shows at once on her face | Changes slowly. He notices late |
| When annoyed or told off | Puffs her cheeks, slants her brows, looks away, goes quiet | Freezes, eyes wide, shoulders up, then scratches his head |
| When happy | A small smile she tries to hide | A big open grin |
| Hints | Drops them, and expects them to be understood | Never gets them |
| Standing still | Neat, hands together, small movements | Loose, shifts his weight, looks around, fiddles with his strap |
| Walking | Short, tidy, even steps | Long, relaxed, slightly clumsy steps |

### Expressions

Made from brows, eyelids, eyes, cheeks and mouth, and blended, never switched.

| Shared | Hers | His |
|---|---|---|
| Calm, smile, surprised, sleepy | Pout with one puffed cheek, glare, looking away, hidden smile | Confused, nervous, sheepish, proud |

### Together

The character the player does not choose lives in the valley too, so the two can react to each other. Small moments, a few seconds each, mostly without words:

- She looks at the flowers, then at him, then at the flowers. He admires the fence. She pouts.
- He sits down with muddy boots. She stares. He slowly looks at his boots.
- He eats the strawberry she was saving. She turns her back. He brings her another, and she hides a smile.
- She tells him off for swinging the axe near the cat. He nods at everything and has understood nothing.
- It gets cold by the Hearth. She says she is not cold. He believes her. A moment later he notices, and gives her his jacket.

### Limits

- It is always warm underneath. She is annoyed because she cares, and it passes in seconds.
- Never cruel, never a punishment, and never something the player must repair. There is no mood meter.
- Moments are rare enough to stay charming, never repeat back to back, and never interrupt what the player is doing.
- Write our own moments and words. Do not copy scenes or lines from the anime.

## What the clothes system needs

- Two body shapes. Every existing piece must fit both.
- New slots: **waist** and **hands**. The strap goes in **bag**.
- New hair colours: purple and red. Eye colour becomes a choice.
- A face that can show every expression listed above.
- Every new piece is an entry in the settings, takes the usual dyes, and mixes with all the others.

## Done when

- Beside the reference, the owner recognises the face, hair and outfit, and beside the cottage it still looks like Hearthwood.
- It reads well at normal playing distance as well as up close.
- Someone who has not read this brief can describe both personalities after watching them for a minute.
- Hair, sash and dress move softly, and nothing pokes through while walking, running, chopping, kneeling or carrying.
- Old saves still load, and `node tools/perf.mjs` stays within budget.
- The owner has seen pictures of the front, side and back, and approved them.
