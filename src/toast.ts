/** Short confirmation at the bottom of the screen. */
let say: (t: string) => void = () => {}
export const toast = (t: string) => say(t)
export const onToast = (f: (t: string) => void) => { say = f }
