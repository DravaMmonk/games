import { buzz, cue } from 'kernel/view'

// Invalid moves and submitted mistakes share the workbench's two error sounds.
export function rejectMove(submitted = false) {
  cue(submitted ? 'miss' : 'blocked')
  buzz(submitted ? [20, 40, 20] : 20)
}
