import { createSave, memoryStore } from '../../engine/save/index.ts'
import { touring } from './touring'
export const save = createSave({ key: 'hearthwood', version: 1, store: touring ? memoryStore() : undefined })
