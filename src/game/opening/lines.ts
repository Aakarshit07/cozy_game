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
  mended: { sister: ['There. Stay.', 'I want to see how far the mist went. Small sticks would make a torch.'], brother: ['It’s nearly straight!', 'I wonder how far the mist went. I could make a torch from small sticks.'] },
  sticks: ['That’s enough for a torch.'],
  torch: ['Now I can see where I’m going.'],
  edge: { sister: ['It stops here, like a wall.', 'So that’s as far as a small fire goes. I’m tired. I’ll sit by it for a while.'], brother: ['Hello again, mist.', 'Our fire pushed it all the way here. I’m sleepy. The fire looks nice.'] },
  noTorch: ['I should light the torch first.'],
  morning: { sister: ['I wasn’t sleeping. I was resting my eyes.', 'It’s light enough to see that picture now.'], brother: ['Morning! It really is morning this time.', 'I can see the picture on the wall now.'] },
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
export const otherOf = (who: Person): Person => (who === 'sister' ? 'brother' : 'sister')
