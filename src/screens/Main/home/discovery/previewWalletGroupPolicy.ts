import type {PreviewProduct} from './previewTypes';

/**
 * Consumer-only group-buy samples. NEVER pass these IDs to an order, wallet
 * transfer, payment RPC or merchant backend. These are not real promotions.
 */
type CampaignSeed = Readonly<{productId: string; title: string; discountPercent: number}>;
const CAMPAIGNS: readonly CampaignSeed[] = [
  {productId: 'preview-002', title: 'Studio wireless headphones', discountPercent: 15},
  {productId: 'preview-027', title: 'The classic cotton tee', discountPercent: 14},
  {productId: 'preview-013', title: 'The everyday ceramic mug', discountPercent: 12},
  {productId: 'preview-037', title: 'Everyday insulated bottle', discountPercent: 13},
  {productId: 'preview-025', title: 'Cloud-soft cushion insert', discountPercent: 16},
  {productId: 'preview-040', title: 'Everyday medium-roast coffee', discountPercent: 10},
];

export type PreviewGroupOffer = Readonly<{
  productId: string;
  normalPricePhp: number;
  groupPricePhp: number;
  savingPhp: number;
  discountPercent: number;
}>;
export type PreviewGroupParticipant = Readonly<{id:string; name:string; joinedAtMs:number; photoIndex:number}>;
export type PreviewGroupSession = Readonly<{
  id: string;
  productId: string;
  currentMembers: number;
  participants: readonly PreviewGroupParticipant[];
  requiredMembers: number;
  endsAtMs: number;
}>;
export type PreviewGroupJoin = Readonly<{
  groupId: string;
  productId: string;
  requiredUsdCents: number;
}>;

const sessionGroups = new Map<string, readonly PreviewGroupSession[]>();

export function getPreviewGroupOffer(product: PreviewProduct): PreviewGroupOffer | null {
  if (product.currency !== 'PHP') return null;
  const seed = CAMPAIGNS.find(item => item.productId === product.id && item.title === product.title);
  if (!seed || !Number.isFinite(product.price) || product.price <= 0) return null;
  const groupPricePhp = Math.max(1, Math.round(product.price * (100 - seed.discountPercent) / 100));
  return {
    productId: product.id, normalPricePhp: product.price,
    groupPricePhp, savingPhp: Math.max(0, product.price - groupPricePhp),
    discountPercent: seed.discountPercent,
  };
}

/** Stable per-product demo sessions while the JS runtime lives.
 * The timer restarts when the preview runtime restarts; it is not a merchant
 * deadline, a real group or a server-authoritative offer.
 */
export function getPreviewGroupSessions(productId: string): readonly PreviewGroupSession[] {
  const existing = sessionGroups.get(productId);
  if (existing) return existing;
  const now = Date.now();
  // Several explicitly fictional groups make the compact list feel like the
  // reference app's rotating queue, without inventing live buyers.
  const examples = [
    {id: 'a', members: 1, required: 2, minutes: 14},
    {id: 'b', members: 2, required: 3, minutes: 23},
    {id: 'c', members: 1, required: 2, minutes: 29},
    {id: 'd', members: 3, required: 4, minutes: 39},
    {id: 'e', members: 2, required: 3, minutes: 48},
    {id: 'f', members: 4, required: 5, minutes: 56},
  ] as const;
  const names = ['M**a','J**n','A**x','C**e','L**a','R**y','S**i','D**n','K**m','P**l'];
  const created = examples.map((example,index) => ({
    id: productId + '-group-' + example.id,
    productId, currentMembers: example.members,
    participants: Array.from({length:example.members},(_,person)=>({
      id:productId+'-'+example.id+'-member-'+person, name:names[(index*2+person)%names.length],
      joinedAtMs:now-(example.members-person)*60_000, photoIndex:(index*2+person)%7,
    })),
    requiredMembers: example.required,
    endsAtMs: now + example.minutes * 60_000,
  }));
  sessionGroups.set(productId, created);
  return created;
}

/** Latest three participant records, newest first. A local join is newer than every seeded participant. */
export function previewLatestGroupParticipants(group: PreviewGroupSession, joined = false): PreviewGroupParticipant[] {
  const members = [...group.participants];
  if (joined) members.push({id:group.id+'-you',name:'You',joinedAtMs:Math.max(0,...members.map(member=>member.joinedAtMs))+1,photoIndex:-1});
  return members.sort((a,b)=>b.joinedAtMs-a.joinedAtMs||b.id.localeCompare(a.id)).slice(0,3);
}

export function previewGroupSecondsRemaining(deadlineMs: number, nowMs: number): number {
  return Number.isFinite(deadlineMs) && Number.isFinite(nowMs)
    ? Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000)) : 0;
}
export function previewGroupClock(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor(total % 3600 / 60);
  const secs = total % 60;
  return [hrs, mins, secs].map(part => String(part).padStart(2, '0')).join(':');
}
export function requiredPreviewWalletUsdCents(groupPricePhp: number, phpPerUsd: number): number | null {
  if (!Number.isFinite(groupPricePhp) || groupPricePhp <= 0 ||
      !Number.isFinite(phpPerUsd) || phpPerUsd <= 0) return null;
  // Round UP, never down, at wallet USD cent precision.
  return Math.ceil(groupPricePhp / phpPerUsd * 100 - 1e-9);
}
export type PreviewWalletEligibility = Readonly<{
  allowed: boolean;
  reason: 'eligible' | 'expired' | 'already_joined' | 'invalid_quote' | 'insufficient_funds';
  requiredUsdCents: number;
  remainingUsdCents: number;
}>;
export function checkPreviewWalletGroupEligibility(args: {
  balanceUsd: number;
  phpPerUsd: number;
  groupPricePhp: number;
  committedUsdCents: number;
  nowMs: number;
  endsAtMs: number;
  alreadyJoined?: boolean;
}): PreviewWalletEligibility {
  const required = requiredPreviewWalletUsdCents(args.groupPricePhp, args.phpPerUsd);
  const balance = Number.isFinite(args.balanceUsd) && args.balanceUsd >= 0
    ? Math.floor(args.balanceUsd * 100 + 1e-7) : 0;
  const committed = Number.isFinite(args.committedUsdCents) && args.committedUsdCents >= 0
    ? Math.floor(args.committedUsdCents) : 0;
  const remaining = Math.max(0, balance - committed);
  const core = {requiredUsdCents: required ?? 0, remainingUsdCents: remaining};
  if (args.alreadyJoined) return {...core, allowed: false, reason: 'already_joined'};
  if (previewGroupSecondsRemaining(args.endsAtMs, args.nowMs) <= 0)
    return {...core, allowed: false, reason: 'expired'};
  if (required === null) return {...core, allowed: false, reason: 'invalid_quote'};
  if (remaining < required) return {...core, allowed: false, reason: 'insufficient_funds'};
  return {...core, allowed: true, reason: 'eligible'};
}
