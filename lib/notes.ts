/**
 * Notes from Yam, shown on the finish screen. EDIT FREELY: change the text,
 * add more, delete any. Keep each `id` unique and never reuse an old id for
 * new words (finished workouts remember which note they showed by id).
 *
 * `{n}` in a streak note becomes the number of weeks.
 *
 * Which kind she gets after a workout, first match wins:
 *   first   her very first workout in the app
 *   streak  this workout completed a streak milestone (4, 8, 12… weeks)
 *   goal    this workout hit her weekly goal
 *   pr      she set a personal record
 *   finish  any other workout
 * Within a kind she sees every note once before any repeats.
 */
export type NoteKind = "first" | "streak" | "goal" | "pr" | "finish";

export const NOTES: Record<NoteKind, { id: string; text: string }[]> = {
  first: [{ id: "first-1", text: "Your very first Smush Lifts workout! I made this just for you. Love, Yam" }],

  finish: [
    { id: "fin-1", text: "Another one done. So proud of you, Smush." },
    { id: "fin-2", text: "You showed up. That's the whole secret." },
    { id: "fin-3", text: "Strong girl. Now go drink some water." },
    { id: "fin-4", text: "Duchess wants to know why you're stronger than her now." },
    { id: "fin-5", text: "Look at you, logging workouts like a pro." },
    { id: "fin-6", text: "That's a wrap! Treat yourself to something nice." },
    { id: "fin-7", text: "Every set counts. Today counted." },
    { id: "fin-8", text: "Pretzel Parooze tonight? You earned it." },
    { id: "fin-9", text: "Future you says thank you." },
    { id: "fin-10", text: "Gym: 0. Smush: 1." },
    { id: "fin-11", text: "Can't believe how hard you work. Love you." },
    { id: "fin-12", text: "Done and dusted. Now go stretch!" },
    { id: "fin-13", text: "You make this look easy (I know it isn't)." },
    { id: "fin-14", text: "One step closer to whatever you're chasing." },
    { id: "fin-15", text: "That workout had main-character energy." },
    { id: "fin-16", text: "Rest up. Muscles grow on the couch too." },
    { id: "fin-17", text: "I'd spot you anytime." },
    { id: "fin-18", text: "Smush 1, excuses 0." },
  ],

  pr: [
    { id: "pr-1", text: "New record! Who even are you?!" },
    { id: "pr-2", text: "PR alert! Duchess is wagging her whole body for you." },
    { id: "pr-3", text: "Stronger than last time. That's the whole game." },
    { id: "pr-4", text: "Look at that number. Unreal." },
    { id: "pr-5", text: "Record broken. Dinner's on me to celebrate." },
    { id: "pr-6", text: "You just did more than you've ever done. Wow." },
  ],

  goal: [
    { id: "goal-1", text: "Weekly goal: done. You're unstoppable." },
    { id: "goal-2", text: "That's the week handled. So proud of you." },
    { id: "goal-3", text: "Goal hit! The rest of the week is a bonus." },
  ],

  streak: [
    { id: "streak-1", text: "{n} weeks in a row. That's a habit now." },
    { id: "streak-2", text: "{n}-week streak! Consistency queen." },
    { id: "streak-3", text: "{n} straight weeks. I'm in awe of you." },
  ],
};

export function findNote(id: string | null | undefined) {
  if (!id) return null;
  for (const [kind, notes] of Object.entries(NOTES) as [NoteKind, (typeof NOTES)[NoteKind]][]) {
    const note = notes.find((n) => n.id === id);
    if (note) return { kind, ...note };
  }
  return null;
}
