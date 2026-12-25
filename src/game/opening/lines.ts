import type { Person } from '../people'

type Say = string[] | Record<Person, string[]>
const LINES = {
  haze: { sister: ['Who turned that off?', 'Wait. Where am I?'], brother: ['Is it morning? It doesn’t look like morning.', 'Where is this?'] },
  cold: { sister: ['I can’t remember anything. And it’s freezing in here.'], brother: ['I can’t remember anything. Why is it so cold?'] },
  coat: ['I can’t go out like this. I’d freeze.'],
  dressed: { sister: ['Better. There’s another bed. Somebody folded that blanket.'], brother: ['That’s nice and warm. Oh, there’s another bed.'] },
  note: { sister: ['Who is telling me what to do?', 'And what fire? It’s gone out. I’ll look outside.'], brother: ['What fire?', 'Oh. That one. It went out. Maybe there’s wood outside.'] },
  dark: { sister: ['I can’t see a thing in this mist.', 'The wood basket is empty too. There must be some left over somewhere.'], brother: ['Hello? Mist?', 'The wood basket is empty. Some must be lying around here.'] },
  gathered: ['That should be enough. The fireplace is inside.'],
  needsWood: ['I need some wood first.'],
  parted: { sister: ['Oh. It doesn’t like that.', 'That broken shutter keeps shaking the flame. I should mend it.'], brother: ['Did I do that?', 'The wind comes in by that broken shutter. The fire doesn’t like it.'] },
  tooDark: ['There’s a picture here, but it’s too dark to make out.'],
  later: ['An old picture. I’ll look at it properly after I’ve eaten.'],
  mended: { sister: ['There. Stay.', 'I want to see how far the mist went. Small sticks would make a torch.'], brother: ['It’s nearly straight!', 'I wonder how far the mist went. I could make a torch from small sticks.'] },
  sticks: ['That’s enough for a torch.'],
  torch: ['Now I can see where I’m going.'],
  edge: { sister: ['It stops here, like a wall.', 'So that’s as far as a small fire goes. I’m tired. I’ll sit by it for a while.'], brother: ['Hello again, mist.', 'Our fire pushed it all the way here. I’m sleepy. The fire looks nice.'] },
  noTorch: ['I should light the torch first.'],
  morning: { sister: ['I wasn’t sleeping. I was resting my eyes.', 'The jars are all empty. And two bowls, washed.', 'I’m not hungry. That was the house.'], brother: ['Morning! It really is morning this time.', 'Empty jar. Empty jar. Two clean bowls.', 'I could eat a door.'] },
  eaten: { sister: ['A bit sour. I’m not complaining.', 'This was somebody’s home. What else did they leave?'], brother: ['Best berry I ever had. I think. I can’t remember the others.', 'I wonder who lived here.'] },
  recipe: { sister: ['Any three things? That isn’t a recipe. That’s a dare.'], brother: ['Any three things! I can do three.'] },
  pan: { sister: ['A good pot, and nobody in it. I’m borrowing you.'], brother: ['A pot! It fits on my head. I checked.'] },
  scrap: { sister: ['This edge fits my note.', 'The wind took it out through that shutter.'], brother: ['It’s the same handwriting!', 'It must have blown out of our window.'] },
  next: ['There’s another house over there.'],
  seeds: { sister: ['Tomato seeds. These need ground that’s awake.', 'And those are paw prints.'], brother: ['Tomatoes! Very small ones. Oh, they’re seeds.', 'Something with paws walked by here.'] },
  foxes: { sister: ['Oh. You have babies.', 'I’ll whisper.'], brother: ['Hello. And hello. And hello.', 'They live here now. Good.'] },
  hook: { sister: ['There’s a pale ring where a pot used to hang. And no hook.', 'Of course there isn’t.'], brother: ['There’s a pale ring here. Somebody took their pot, and the hook too.', 'Cold mushrooms, then.'] },
  'cold hearth': { sister: ['There you are. You’re enormous.', 'And stone cold. This will need real logs. The pale trees should do.'], brother: ['It’s even bigger than in the picture!', 'It needs big wood. Those pale trees by the path look dry.'] },
  scraps: { sister: ['It worked. Obviously it worked.', 'There’s something white in the grass. More of my note?'], brother: ['It worked! Everything is so green!', 'Is that paper in the grass?'] },
  found: ['Another piece. The torn edges fit.'],
  whole: { sister: ['The other bed. Somebody lived here with me.', 'And they left to help.'], brother: ['The other bed! I live with somebody.', 'They went out to help. All by themselves.'] },
  chart: { sister: ['Our whole valley. And a dotted line going out of it.', 'You had better have packed a coat.'], brother: ['There’s a dotted line. I’m good at those.', 'You just go where it goes.'] },
  ribbon: ['A ribbon, tied in a very cross knot.', 'You went this way.'],
  button: ['A wooden button, hung on a string.', 'You went this way. And your coat won’t close.'],
  picture: {
    sister: ['That’s me. Who are the others?', 'Our fire moved the mist this far. So that one...'],
    brother: ['That’s a lot of sausages.', 'And ours was only small, and the mist still moved.'],
  },
  out: ['The torch burned down. There are sticks all around.'],
  noSticks: ['I need a small stick for that. They’re lying all around.'],
  daylight: ['It’s light. I don’t need the torch now.'],
} satisfies Record<string, Say>
export type Line = keyof typeof LINES

export const linesFor = (line: Line, who: Person): string[] => { const say: Say = LINES[line]; return Array.isArray(say) ? say : say[who] }

export const NOTES: Record<Person, string[]> = {
  sister: ['Keep the fire going.', 'Don’t wander off.'],
  brother: ['Keep the fire going. I think that’s important.', 'Don’t go far.'],
}
export const SCRAP: Record<Person, string[]> = {
  sister: ['Gone to find food,', 'and a way to stop this mist.', 'Back before you wake up.', 'Look under my pillow.'],
  brother: ['Gone to find food,', 'and something to stop the mist.', 'Back before you wake up. Probably.', 'Look under my pillow.'],
}
export const wholeNote = (by: Person) => [...SCRAP[by].slice(0, 2), ...NOTES[by], ...SCRAP[by].slice(2)]
export const RECIPE = ['Stew', 'Any three things.', 'A pot.', 'Patience.']
export const otherOf = (who: Person): Person => (who === 'sister' ? 'brother' : 'sister')
