// Curated, not AI-generated — this is sensitive territory (job-search
// financial anxiety, self-worth) and hand-written text is safer than
// letting a model improvise tone here. Rotates once per day, deterministically,
// so it doesn't feel random or repeat within the same day.
export const AFFIRMATIONS: string[] = [
  "Money stress right now is about your bank balance, not your worth. Those are two different numbers.",
  "A rough job search is a math problem, not a verdict on who you are.",
  "You don't have to fix your whole career today. One nudge is enough.",
  "Being unemployed is a situation. It is not an identity.",
  "The anxiety is real. The conclusion your brain jumps to about yourself usually isn't.",
  "Forgetting to follow up isn't a character flaw — it's a memory system that needs external support. That's what this app is for.",
  "You're allowed to feel behind and still be doing this exactly right.",
  "Every outreach you send is evidence, not a gamble — the more you send, the more the odds work for you, not against you.",
  "Rejections are information about fit, not about your value. Most of them aren't even about you.",
  "This is temporary. Bank balances go up again. Momentum comes back.",
  "You're not lazy. You have a brain that needs structure, and you're building it right now.",
  "One sent email today is a full day. You don't need five.",
  "The version of you that's anxious about money is the same version capable of getting hired. They're not in conflict.",
  "Progress here looks like showing up, not like feeling calm while you do it.",
  "You don't owe anyone — including yourself — a perfect job search.",
  "It's okay to snooze something. Guilt doesn't send emails faster.",
  "However long this takes, it's not a measure of your competence.",
  "Financial pressure makes everything feel urgent and personal. It's urgent. It's not personal.",
  "You're allowed to want this to be over. That doesn't mean you're doing it wrong.",
  "Small, boring, repeated actions are what actually get people hired. You're doing the right thing, even when it feels like not enough.",
];

export function getTodaysAffirmation(date: Date = new Date()): string {
  const dayOfYear = Math.floor(
    (date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86400000,
  );
  return AFFIRMATIONS[dayOfYear % AFFIRMATIONS.length];
}
