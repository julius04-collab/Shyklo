// Shared types and fixed lists. The wants and moods must match the checks in supabase/setup.sql.
export type Want = 'Friends' | 'Dating' | 'Open to both'
export type Mood = 'Up for talking' | 'Replies slowly' | 'Text only'
export const WANTS: Want[] = ['Friends', 'Dating', 'Open to both']
export const MOODS: Mood[] = ['Up for talking', 'Replies slowly', 'Text only']
export const INTERESTS = ['Afrobeats', 'Football', 'Anime', 'Books', 'Photography', 'Gaming', 'Design', 'Coding', 'Cooking', 'Films', 'Fitness', 'Chess', 'Fashion', 'Night walks', 'Faith', 'Business']

/** What the server lets you see of someone. Missing fields are ones they keep private. */
export interface Person { id: string; name: string; bio: string; interests: string[]; mood: Mood; age?: number; want?: Want; km?: number; /** Path of the clear photo, once it has opened. */ photo?: string; blur?: string; open: boolean }
export const distance = (p: Person) => p.km === undefined ? '' : p.km > 20 ? 'Within 50 km' : `Within ${p.km} km`
export const named = (p: Person) => p.age === undefined ? p.name : `${p.name}, ${p.age}`
export const facts = (...x: (string | undefined | false)[]) => x.filter(Boolean).join(' · ')

export interface Reply { id: string; by: string; text: string; at: number }
export interface Post { id: string; by: string; text: string; at: number; /** The exact server time, for loading older posts. */ sent?: string; likes: number; liked: boolean; saved: boolean; count: number; photo?: string; /** The post being reposted. */ quote?: string; quoted?: boolean }

export interface Question { q: string; options: string[] }
export const QUESTIONS: Question[] = [
  { q: 'It’s 2am and you’re hungry. What do you do?', options: ['Cold jollof from the pot', 'Noodles, extra egg', 'Go back to sleep'] },
  { q: 'An unknown number is calling. What happens?', options: ['I let it ring', 'I pick up and say nothing', 'I answer like a normal person'] },
  { q: 'The plan for tonight just got cancelled. How do you feel?', options: ['Relieved', 'A bit sad', 'I was the one who cancelled'] },
]
/** Both people get the same question because they share the same pair. Keep the order of QUESTIONS. */
export const questionFor = (pair: string) => QUESTIONS[[...pair].reduce((a, c) => a + c.charCodeAt(0), 0) % QUESTIONS.length]
