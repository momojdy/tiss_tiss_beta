import { referenceAssets } from '../../ArtsLits/assets';
import { BOOKS, catalog, exhibitions, works } from '../../ArtsLits/catalog';
import { discoveryItem } from '../../ArtsLits/homeRegistry';
import { FOLLOWING_POSTS, followingProducts } from '../home/discovery/previewFollowingModel';
import type { ProfileActivity, ServerProfileActivity } from '../../../lib/profileActivityStore';
import type { Post } from './profilePreviewModel';

function collectionEntry(id: string, locale: string) {
  const language = locale === 'fr' || locale === 'ht' ? locale : 'en';
  if (id.startsWith('Discovery: ')) {
    const item = discoveryItem(id.slice(11), language);
    if (item) return { title: item.title, asset: item.asset, details: item.caption };
  }
  const product = catalog.find(item => item[0] === id);
  if (product) return { title: product[1], asset: product[3], details: product[4] };
  const artwork = works.find(item => item[0] === id);
  if (artwork) return { title: artwork[0], asset: artwork[2], details: artwork[1] };
  const book = BOOKS.find(item => item[0] === id);
  if (book) return { title: book[0], asset: book[0], details: book[1] };
  const exhibition = exhibitions.find(item => item[0] === id);
  if (exhibition) return { title: exhibition[0], asset: exhibition[2], details: exhibition[3] };
}

export function profileActivityPosts(activity: ProfileActivity, locale: string): Post[] {
  const liked = activity.liked.flatMap((id): Post[] => {
    const post = FOLLOWING_POSTS.find(item => item.id === id);
    return post ? [{
      id: 'liked:' + id, title: post.caption, image: followingProducts(post)[0]?.images[0], byline: post.authorName,
      private: true, liked: true, saved: false, reacted: false, activity: { kind: 'liked', id },
    }] : [];
  });
  const collected = activity.collected.flatMap((id): Post[] => {
    const item = collectionEntry(id, locale);
    return item ? [{
      id: 'collected:' + id, title: item.title, image: referenceAssets[item.asset], byline: 'Arts & Lits', details: item.details,
      private: true, liked: false, saved: true, reacted: false, activity: { kind: 'collected', id },
    }] : [];
  });
  return [...liked, ...collected];
}

export function profileWorkPosts(activity: ServerProfileActivity, owner: string): Post[] {
  return activity.works.map(work => {
    const selected = new Set(activity.workSelections.filter(selection => selection.id === work.id).map(selection => selection.kind));
    return {
      id: 'work-' + work.id, title: work.caption, image: work.image_url ? { uri: work.image_url } : undefined,
      private: work.private_work, signature: work.creator_signature ?? undefined,
      signatureColor: work.creator_signature_color ?? undefined, signatureChoice: work.creator_signature_choice ?? undefined,
      liked: selected.has('liked'), saved: selected.has('collected'), reacted: selected.has('reacted'),
      work: { id: work.id, own: work.user_id === owner, mediaPath: work.media_path },
    };
  });
}
