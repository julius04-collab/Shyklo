// Sample people and posts for the preview. Supabase replaces this file's data.
export type Want = 'Friends' | 'Dating' | 'Open to both'
export type Mood = 'Up for talking' | 'Replies slowly' | 'Text only'
export const WANTS: Want[] = ['Friends', 'Dating', 'Open to both']
export const MOODS: Mood[] = ['Up for talking', 'Replies slowly', 'Text only']
export const INTERESTS = ['Afrobeats', 'Football', 'Anime', 'Books', 'Photography', 'Gaming', 'Design', 'Coding', 'Cooking', 'Films', 'Fitness', 'Chess', 'Fashion', 'Night walks', 'Faith', 'Business']

export interface Person {
  id: string; name: string; age: number; distance: string; interests: string[]; mood: Mood; want: Want; bio: string; photo: string
  /** Preview only: whether this sample person waves back. */
  wavesBack: boolean
}
const p = (n: number) => `./people/p${n}.jpg`
export const PEOPLE: Person[] = [
  { id: 'tolu', name: 'Tolu', age: 24, distance: 'Under 1 km', interests: ['Afrobeats', 'Night walks', 'Fashion'], mood: 'Up for talking', want: 'Open to both', bio: 'I make beats at night and sell shoes by day. Better over text than in person at first.', photo: p(1), wavesBack: true },
  { id: 'emeka', name: 'Emeka', age: 27, distance: 'About 2 km', interests: ['Football', 'Films'], mood: 'Replies slowly', want: 'Friends', bio: 'Ask me about anything except my week.', photo: p(2), wavesBack: false },
  { id: 'zainab', name: 'Zainab', age: 25, distance: 'About 3 km', interests: ['Books', 'Cooking'], mood: 'Text only', want: 'Friends', bio: 'Usually reading somewhere quiet.', photo: p(3), wavesBack: true },
  { id: 'dayo', name: 'Dayo', age: 29, distance: 'About 3 km', interests: ['Photography', 'Night walks'], mood: 'Up for talking', want: 'Open to both', bio: 'New here. Looking for people to walk and take pictures with.', photo: p(4), wavesBack: true },
  { id: 'kemi', name: 'Kemi', age: 23, distance: 'About 4 km', interests: ['Design', 'Fashion'], mood: 'Text only', want: 'Friends', bio: 'Freelancer. I go days without speaking to anyone and would like to fix that.', photo: p(5), wavesBack: true },
  { id: 'femi', name: 'Femi', age: 26, distance: 'About 5 km', interests: ['Chess', 'Coding'], mood: 'Replies slowly', want: 'Dating', bio: 'Will play you at chess before I say hello.', photo: p(6), wavesBack: false },
]
export const personById = (id: string) => PEOPLE.find(x => x.id === id)

export interface Reply { id: string; by: string; text: string; at: number }
export interface Post { id: string; by: string; text: string; at: number; likes: number; replies: Reply[]; image?: string; mediaId?: string; /** The post being reposted. */ quote?: string }
const min = 60_000
export const samplePosts = (now: number): Post[] => [
  { id: 's1', by: 'zainab', at: now - 12 * min, likes: 34, image: './people/coffee.jpg', text: 'Found a café with working sockets and nobody asking if I want company. Not telling you where. Fine, message me.', replies: [{ id: 'r1', by: 'kemi', text: 'The sockets are the real story here', at: now - 9 * min }] },
  { id: 's2', by: 'emeka', at: now - 40 * min, likes: 128, text: 'Do you people actually enjoy phone calls or are we all pretending?', replies: [{ id: 'r2', by: 'tolu', text: 'I watch it ring until it stops', at: now - 31 * min }, { id: 'r3', by: 'femi', text: 'Send a text first. Then still don’t call.', at: now - 22 * min }] },
  { id: 's3', by: 'kemi', at: now - 65 * min, likes: 212, text: 'Third week freelancing from home and I just said good morning to the generator.', replies: [{ id: 'r4', by: 'zainab', text: 'Did it answer?', at: now - 50 * min }] },
  { id: 's4', by: 'dayo', at: now - 190 * min, likes: 57, text: 'Anyone up for a quiet photo walk on Saturday morning? Four people maximum.', replies: [] },
]

export interface Question { q: string; options: string[] }
export const QUESTIONS: Question[] = [
  { q: 'It’s 2am and you’re hungry. What do you do?', options: ['Cold jollof from the pot', 'Noodles, extra egg', 'Go back to sleep'] },
  { q: 'An unknown number is calling. What happens?', options: ['I let it ring', 'I pick up and say nothing', 'I answer like a normal person'] },
  { q: 'The plan for tonight just got cancelled. How do you feel?', options: ['Relieved', 'A bit sad', 'I was the one who cancelled'] },
]
const hash = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0)
export const questionFor = (id: string) => QUESTIONS[hash(id) % QUESTIONS.length]
export const sampleAnswer = (id: string) => questionFor(id).options[hash(id) % 2]
