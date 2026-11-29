import { Booking } from './stayzTypes';
import { hoursBetween } from './stayzDates';

export const doorCodeVisible = (b: Booking, now = new Date()) => (b.status === 'Upcoming' || b.status === 'Checked in') && hoursBetween(now, new Date(b.start)) <= 2 && now < new Date(b.end);

export const canExtend = (b: Booking, now = new Date()) => {
  if (now >= new Date(b.end) || b.change?.status === 'pending') return false;
  if (!b.extOn || !b.extPrice || b.extension?.status === 'pending') return false;
  return b.status === 'Upcoming' || b.status === 'Accepted' || b.status === 'Checked in';
};

export const canChange = (b: Booking) => (b.status === 'Upcoming' || b.status === 'Accepted') && b.change?.status !== 'pending' && b.extension?.status !== 'pending' && new Date(b.start) > new Date();

export const canReview = (b: Booking) => b.status === 'Completed' && !b.reviewed;

export const bucketOf = (b: Booking, now = new Date()) => {
  if (b.status === 'Cancelled' || b.status === 'No-show') return 'Cancelled';
  if (b.status === 'Completed' || new Date(b.end)<=now) return 'Past';
  if (b.status === 'Checked in') return 'In stay';
  return 'Upcoming';
};
