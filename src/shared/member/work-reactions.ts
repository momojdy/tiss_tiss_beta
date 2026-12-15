export const workReactionOptions = [
  { key: 'thumbs_up', emoji: '👍', label: 'Thumbs up' },
  { key: 'heart', emoji: '❤️', label: 'Love' },
  { key: 'laugh', emoji: '😂', label: 'Laugh' },
  { key: 'surprised', emoji: '😮', label: 'Surprised' },
  { key: 'sad', emoji: '😢', label: 'Sad' },
  { key: 'thanks', emoji: '🙏', label: 'Thanks' },
] as const;

export type WorkReaction = typeof workReactionOptions[number]['key'];
export const defaultWorkReaction: WorkReaction = 'thumbs_up';

export function isWorkReaction(value: unknown): value is WorkReaction {
  return workReactionOptions.some(option => option.key === value);
}

export function reactionAfterPick(current: WorkReaction | null, picked: WorkReaction): WorkReaction | null {
  return current === picked ? null : picked;
}
