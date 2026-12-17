const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const serve = require('../../../scripts/serve-census-export.cjs');
const { id:owner, visit } = require('./fixture.cjs');

const [root, out] = process.argv.slice(2);
if (!root || !out) throw new Error('Pass the Expo web export and an evidence directory.');
const mode = process.env.VISUAL_MODE || 'light';
const viewport = mode === 'dark' ? { width: 320, height: 740 } : { width: 390, height: 844 };
const code = process.env.VISUAL_LOCALE || 'en';
const languages = { en: 'English', ht: 'Kreyòl Ayisyen', fr: 'Français', es: 'Español', 'zh-Hans': '简体中文' };
assert(code in languages);
const dict = {};
const src = fs.readFileSync(path.join(__dirname, '../../../src/lib/mainLanguageCopy.ts'), 'utf8');
new Function('exports', ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(dict);
const t = text => dict.translateMain(text, code);
const server = serve(root);
const cases = [];
let rejected = 0;
let deny = false;
const saved = { discover_phone: false, discover_wantiss_id: true, discover_email: false, discover_qr: true,
  moments_visibility: 'friends', membership_visibility: 'private', membership_visibility_confirmed: true };
const kind = process.env.MEMBER_CASE || 'privacy';
const managedMembership = kind === 'membership-readback' && process.env.MEMBERSHIP_MANAGED_COPY === '1';
const membershipKey = 'dictionary.account.me.membershippreview';
const membershipComparison = managedMembership ? (code === 'fr' ? 'QA · Comparaison' : 'QA · Comparison') : 'Membership comparison';
const membershipStart = managedMembership ? 'QA · Membership start' : 'Start your membership journey';
const wardrobeKey = 'dictionary.account.me.wardrobeimportpreview';
const managedWardrobe = kind === 'wardrobe' && process.env.WARDROBE_MANAGED_COPY === '1';
const wardrobeTitle = managedWardrobe ? (code === 'fr' ? 'QA · Choix des photos' : 'QA · Choose photos') : 'Choose photos';
const populated = process.env.SOCIAL_PROFILE_DATA === 'populated';
const moments = kind === 'moments';
const personal = kind === 'personal';
const skinArchive = kind === 'skin';
const analytics = kind === 'analytics';
const gifts = kind === 'gifts';
const connections = kind === 'connections';
const discussion = kind === 'discussion';
let discussionReads = 0;
let releaseDiscussion;
const firstDiscussionLoad = new Promise(resolve => { releaseDiscussion = resolve; });
let postedComment;
const commentAttempts = [];
const likeAttempts = [];
let followersReads = 0;
let releaseFollowers;
const firstFollowersLoad = new Promise(resolve => { releaseFollowers = resolve; });
const draftRecovery = kind === 'draft-recovery';
let draftListRequested = false;
let draftListReads = 0;
let releaseDrafts;
const firstDraftLoad = new Promise(resolve => { releaseDrafts = resolve; });

let receivedGiftReads = 0;
let releaseAnalytics;
const initialAnalyticsLoad = new Promise(resolve => { releaseAnalytics = resolve; });
let analyticsReadCount = 0;
const analyticsRanges = [];
let personalReads = 0;
let personalSaves = 0;
let authSyncs = 0;
const photos = moments || process.env.SOCIAL_PROFILE_DATA === 'photos';
const allowMoment = process.env.MOMENTS_ACCESS !== 'restricted';
const contactId = '10000000-0000-4000-8000-000000000333';
const momentPath = contactId + '/synthetic-moment.mp4';
const workId = '10000000-0000-4000-8000-000000000311';
const stamp = '2026-12-15T12:00:00Z';
const ownWork = { id:workId, user_id:owner, caption:'Synthetic private work', private_work:true,
  media_path:null, creator_signature:null, created_at:stamp };
const sampleComment = { id:'10000000-0000-4000-8000-000000000313', author_id:contactId,
  name:'Synthetic reviewer', avatar_url:null, body:'Synthetic discussion reply', created_at:stamp,
  can_delete:false, likes:0, liked:false };
const commentDraft = 'Synthetic author response';
const photoWorks = [1,2].map(number => ({ ...ownWork, private_work:false,
  id:'10000000-0000-4000-8000-00000000032'+number, caption:'Synthetic photo work '+number,
  media_path:owner+'/visual-'+number+'.svg' }));
const draft = { id:'10000000-0000-4000-8000-000000000312', edit_version:'fixture-1',
  caption:'Synthetic unpublished draft', private_work:true, media_path:null, signed:false,
  signature_choice:'auto', signature_color:null, remember_privacy:false, updated_at:stamp };

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await visit({ origin: 'http://127.0.0.1:' + server.address().port, viewport,
      language: languages[code], reducedMotion: 'reduce',
      handle: async ({ route, endpoint, method, url, respond }) => {
        if (managedWardrobe && method === 'POST' && endpoint === '/functions/v1/wantiss-public-content') {
          const { locale } = route.request().postDataJSON();
          const payload = locale === 'en' ? { screen_f801acb5:'QA · Choose photos', screen_f27c8ff4:'QA · Album photo {number}' } :
            locale === 'fr' ? { screen_f801acb5:'QA · Choix des photos', screen_f27c8ff4:'' } : null;
          await respond({ content:payload ? [{ content_key:wardrobeKey, locale, version:1, payload }] : [], assets:[] });
          return true;
        }
        if (managedMembership && method === 'POST' && endpoint === '/functions/v1/wantiss-public-content') {
          const { locale } = route.request().postDataJSON();
          const payload = locale === 'en' ? { screen_9163270a:'QA · Comparison', screen_7ebaa5de:membershipStart } :
            locale === 'fr' ? { screen_9163270a:'QA · Comparaison', screen_7ebaa5de:'' } : null;
          await respond({ content:payload ? [{ content_key:membershipKey, locale, version:1, payload }] : [], assets:[] });
          return true;
        }
        if (connections && method === 'POST' && endpoint === '/rest/v1/rpc/wantiss_connections') {
          const { p_kind, p_offset, p_person } = route.request().postDataJSON();
          if (p_kind === 'person') return false;
          assert.equal(p_offset, 0);
          assert.equal(p_person, null);
          const counts = { followers: 1, following: 1, friends: 0 };
          if (p_kind === 'followers' && ++followersReads === 1) {
            await firstFollowersLoad;
            await respond({ message: 'Synthetic connection read unavailable' }, 400);
          } else {
            const people = p_kind === 'friends' ? [] : [{ id: p_kind === 'followers' ? contactId : workId,
              name: p_kind === 'followers' ? 'Synthetic follower' : 'Synthetic followed member',
              avatar_url: null, bio: null, wantiss_number: null, membership_tier: null, friendship: 'none',
              following: p_kind === 'following', follower: p_kind === 'followers' }];
            await respond({ people, counts });
          }
          return true;
        }
        if (gifts && method === 'POST' && endpoint === '/rest/v1/rpc/wantiss_profile_gift_activity') {
          const { p_person, p_direction, p_offset } = route.request().postDataJSON();
          assert.equal(p_person, owner);
          assert.equal(p_offset, 0);
          if (p_direction === 'received' && ++receivedGiftReads === 1) {
            await respond({ message: 'Synthetic gift activity read unavailable' }, 400);
          } else {
            await respond(p_direction === 'received' ? [{ row_key: '10000000-0000-4000-8000-000000000355',
              product_title: 'Synthetic received wish', delivered_at: stamp, shared: false }] : []);
          }
          return true;
        }
        if (gifts && method === 'POST' && ['/rest/v1/rpc/wantiss_goodies_wish_activity',
          '/rest/v1/rpc/wantiss_discover_goodies_wishes'].includes(endpoint)) {
          await respond([]);
          return true;
        }
        if (gifts && method === 'POST' && endpoint === '/rest/v1/rpc/wantiss_wish_recognition_counts') {
          await respond([{ granted: 0, received: 1 }]);
          return true;
        }
        if (skinArchive && method === 'POST' && endpoint === '/functions/v1/wantiss-public-content') {
          const { locale } = route.request().postDataJSON();
          const content = locale === code ? [{
            content_key: 'dictionary.account.me.skinarchivepreview', locale, version: 1, updated_at: stamp,
            payload: { copy_42cf01fbcfed: 'Fixture beauty notebook', copy_14cb31e1075a: 'Fixture edit details' },
          }] : [];
          await respond({ content, assets: [] });
          return true;
        }
        if (personal && method === 'GET' && endpoint === '/rest/v1/profiles' &&
            url.searchParams.get('select') === 'full_name,email,phone_number') {
          assert.equal(url.searchParams.get('id'), 'eq.' + owner);
          personalReads++;
          await respond(personalReads === 1 ? { message: 'Synthetic profile temporarily unavailable' } :
            [{ full_name: 'Visual Sample', email: 'visual-buyer@example.test', phone_number: '+12025550123' }],
          personalReads === 1 ? 400 : 200);
          return true;
        }
        if (personal && method === 'POST' && endpoint === '/rest/v1/rpc/update_my_personal_information') {
          assert.deepEqual(route.request().postDataJSON(), {
            p_full_name: 'Visual Recovery Sample', p_phone_number: '+12025550123',
          });
          personalSaves++;
          await respond({ success: true });
          return true;
        }
        if (personal && method === 'PUT' && endpoint === '/auth/v1/user') {
          const request = route.request().postDataJSON();
          assert.equal(request.data.full_name, 'Visual Recovery Sample');
          assert.equal(request.data.phone_number, '+12025550123');
          authSyncs++;
          await respond(authSyncs === 1 ? { message: 'Synthetic account sync failed' } : {
            id: owner, email: 'visual-buyer@example.test', user_metadata: request.data,
            aud: 'authenticated', role: 'authenticated',
          }, authSyncs === 1 ? 400 : 200);
          return true;
        }
        if(moments && method==='POST' && endpoint==='/rest/v1/rpc/wantiss_connections' &&
           route.request().postDataJSON().p_kind==='person'){
          await respond({people:[{id:contactId,name:'Visual reviewer',avatar_url:null,bio:null,
            wantiss_number:null,membership_tier:null,friendship:'none',following:false,follower:false}],counts:null});
          return true;
        }
        if(moments && method==='GET' && endpoint==='/rest/v1/wantiss_moments'){
          assert.equal(new URL(route.request().url()).searchParams.get('user_id'),'eq.'+contactId);
          await respond(allowMoment?[{id:'10000000-0000-4000-8000-000000000344',body:'Synthetic Moment clip',
            media_type:'video',media_path:momentPath,created_at:stamp}]:[]);
          return true;
        }
        if(moments && method==='POST' && endpoint==='/storage/v1/object/sign/wantiss-moments'){
          assert(allowMoment);
          assert.deepEqual(route.request().postDataJSON().paths,[momentPath]);
          await respond([{path:momentPath,signedURL:'/object/sign/wantiss-moments/'+momentPath}]);
          return true;
        }
        if(moments && method==='GET' && endpoint==='/storage/v1/object/sign/wantiss-moments/'+momentPath){
          assert(allowMoment);
          await route.fulfill({path:path.join(__dirname,'../fixtures/synthetic-moment.mp4'),contentType:'video/mp4'});
          return true;
        }
        if(photos && method==='POST' && endpoint==='/storage/v1/object/sign/wantiss-works'){
          const paths=route.request().postDataJSON().paths;
          assert(paths.every(file=>photoWorks.some(work=>work.media_path===file)));
          await respond(paths.map(file=>({path:file,signedURL:'/object/sign/wantiss-works/'+file})));
          return true;
        }
        if(photos && method==='GET' && endpoint.startsWith('/storage/v1/object/sign/wantiss-works/')){
          const second=endpoint.endsWith('visual-2.svg');
          await route.fulfill({status:200,contentType:'image/svg+xml',body:
            '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320"><rect width="240" height="320" fill="'+
            (second?'#b598bb':'#81aa98')+'"/><circle cx="120" cy="140" r="62" fill="#f5e2ba"/></svg>'});
          return true;
        }
        if(photos && method==='POST' && endpoint==='/rest/v1/rpc/wantiss_creator_header'){
          const ids=route.request().postDataJSON().p_works;
          await respond({likes:1,comments:ids.map(target=>({id:target, target,
            author_id:'10000000-0000-4000-8000-000000000333',name:'Visual reviewer',avatar_url:null,
            body:'Synthetic comment on '+target.slice(-1)})),
            reactions:ids.map(target=>({target,reaction:'heart',total:1}))});
          return true;
        }
        if(photos && method==='POST' && endpoint==='/rest/v1/rpc/wantiss_wish_recognition_counts'){
          await respond([{granted:2,received:3}]);
          return true;
        }
        if (method === 'GET' && endpoint === '/rest/v1/user_profile_visibility') {
          if (deny) { rejected++; await respond({ message: 'Synthetic read unavailable' }, 503); }
          else await respond([saved]);
          return true;
        }
        if(method==='POST' && endpoint==='/rest/v1/rpc/wantiss_get_profile_activity'){
          await respond({ works:photos?photoWorks:populated||discussion?[ownWork]:[], selections:[] });
          return true;
        }
        if(method==='POST' && endpoint==='/rest/v1/rpc/wantiss_work_drafts_list'){
          if (draftRecovery && draftListRequested) {
            if (++draftListReads === 1) {
              await firstDraftLoad;
              await respond({ message: 'Synthetic draft read unavailable' }, 400);
            } else await respond([draft]);
            return true;
          }
          await respond(populated?[draft]:[]);
          return true;
        }
        if(method==='POST' && endpoint==='/rest/v1/rpc/wantiss_content_comments_read'){
          if (!discussion) await respond([]);
          else {
            assert.deepEqual(route.request().postDataJSON(), { p_kind:'work', p_target:workId, p_before:null, p_before_id:null });
            if (++discussionReads === 1) {
              await firstDiscussionLoad;
              await respond({ message:'Synthetic discussion read unavailable' }, 400);
            } else await respond(postedComment ? [postedComment,sampleComment] : [sampleComment]);
          }
          return true;
        }
        if (discussion && method === 'POST' && endpoint === '/rest/v1/rpc/wantiss_content_comment_post') {
          const comment = route.request().postDataJSON();
          assert.equal(comment.p_target, workId);
          assert.equal(comment.p_kind, 'work');
          assert.equal(comment.p_body, commentDraft);
          commentAttempts.push(comment.p_id);
          if (commentAttempts.length === 1) await respond({ message:'Synthetic comment post unavailable' }, 400);
          else {
            assert.equal(comment.p_id, commentAttempts[0]);
            postedComment = { ...sampleComment, id:comment.p_id, author_id:owner, name:'Visual Sample',
              body:comment.p_body, can_delete:true };
            await respond(comment.p_id);
          }
          return true;
        }
        if (discussion && method === 'POST' && endpoint === '/rest/v1/rpc/wantiss_like_work_comment') {
          const { p_work, p_comment, p_liked } = route.request().postDataJSON();
          assert.equal(p_work, workId);
          assert.equal(p_comment, sampleComment.id);
          likeAttempts.push(p_liked);
          if (likeAttempts.length === 1) await respond({ message:'Synthetic comment like unavailable' }, 400);
          else {
            sampleComment.liked = p_liked;
            sampleComment.likes = p_liked ? 1 : 0;
            await respond(p_liked);
          }
          return true;
        }
        if(method==='POST' && endpoint==='/rest/v1/rpc/wantiss_creator_insights_range'){
          if (!analytics) {
            await respond({days:[],works:[],preview:null,owner_view:true});
            return true;
          }
          const { p_work, p_start, p_end } = route.request().postDataJSON();
          if (++analyticsReadCount === 1) await initialAnalyticsLoad;
          analyticsRanges.push({ work: p_work, start: p_start, end: p_end });
          if (p_start === '2026-11-20' && analyticsRanges.filter(item => item.start === p_start).length === 1) {
            await respond({ message: 'Synthetic analytics read unavailable' }, 400);
            return true;
          }
          const work = { id: workId, caption: 'Synthetic published analytics work', media_path: null,
            created_at: p_start + 'T12:00:00Z', likes: 2, comments: 1, collections: 1, reactions: 3 };
          const days = [{ day: p_start, total: 7, likes: 2, comments: 1, collections: 1, reactions: 3 }];
          await respond({ days, works: [work], preview: p_work ? work : null, owner_view: true,
            audience: { tracking_day: p_start, views: 8, unique_viewers: 6, engagement_rate: null,
              days: [{ day: p_start, views: 8, unique_viewers: 6 }] } });
          return true;
        }
        return false;
      },
      exercise: async ({ page, button, label }) => {
        const id = name => page.getByTestId(name);
        const write = name => page.screenshot({ path: path.join(out, mode + '-' + code + '-' + name + '.png'), animations: 'disabled' });
        const settings = async () => {
          await id('home-dock-me').click();
          await label(t('Settings')).click();
          await id('main-appearance-open').waitFor();
        };
        if (kind === 'privacy' || personal || mode === 'dark') {
          await settings();
          if (mode === 'dark') {
            await id('main-appearance-open').click();
            await id('main-appearance-dark').click();
            await id('main-appearance-save').click();
            await id('main-appearance-save').waitFor({ state: 'hidden' });
          }
        } else {
          await id('home-dock-me').click();
        }
        if (personal) {
          await label(t('Personal Information')).click();
          const alert = page.getByRole('alert');
          const name = page.getByRole('textbox', { name: t('Full name'), exact: true });
          await alert.getByText('Could not load personal information').waitFor();
          assert.equal(await name.count(), 0);
          await button('Retry').click();
          await name.waitFor();
          assert.equal(await name.inputValue(), 'Visual Sample');
          assert.equal(await page.getByRole('textbox', { name: t('Phone number'), exact: true }).inputValue(), '2025550123');
          const save = button(t('Save changes'));
          assert.equal(await save.isDisabled(), true);
          await name.fill('Visual Recovery Sample');
          await save.click();
          const retryMessage = alert.getByText('Profile saved. Account sync failed.');
          await retryMessage.waitFor();
          assert.equal(await name.inputValue(), 'Visual Recovery Sample');
          assert.equal(await save.isDisabled(), false);
          const fit = await retryMessage.evaluate(node => {
            const box = node.getBoundingClientRect();
            return box.x >= 0 && box.right <= innerWidth + 1 && node.scrollWidth <= node.clientWidth + 1;
          });
          assert.equal(fit, true);
          await save.click();
          await label('Your personal information has been updated.').waitFor();
          assert.equal(await save.isDisabled(), true);
          assert.deepEqual([personalReads, personalSaves, authSyncs], [2, 2, 2]);
          const back = button(t('Back')).first();
          await back.focus();
          await page.keyboard.press('Enter');
          await id('main-appearance-open').waitFor();
          cases.push({ profileReadReopened: true, formRestored: true, partialSaveShown: true,
            retryPreservedDraft: true, successVisible: true, keyboardBack: true, viewport });
          return;
        }
        if (kind === 'privacy') {
          deny = code === 'zh-Hans';
          await label(t('Privacy & Permissions')).click();
          const privacy = id('account-privacy-screen');
          const phone = privacy.getByRole('switch', { name: t('Phone number') });
          if (deny) {
            await privacy.getByRole('alert').waitFor({ timeout: 18000 });
            assert(rejected > 0);
            assert.equal(await privacy.getByRole('switch').count(), 0);
            assert.equal(await button(t('Save permissions'), privacy).count(), 0);
            deny = false;
            await button(t('Try again'), privacy).click();
            cases.push('Read fails closed and retry restores stored privacy settings');
          }
          await phone.waitFor();
          assert.equal(await phone.isChecked(), false);
          const header = privacy.getByText(t('Privacy & Permissions'), { exact: true });
          const measured = await header.evaluate(node => ({
            viewport: document.documentElement.scrollWidth, weight: getComputedStyle(node).fontWeight,
            overflow: node.scrollWidth > node.clientWidth + 1,
          }));
          const background = await privacy.evaluate(node => getComputedStyle(node).backgroundColor);
          assert.equal(measured.viewport, viewport.width);
          if (code === 'fr' && mode === 'dark') await write('fr-privacy-heading');
          const expectedOverflow = process.env.BASELINE_PRIVACY_OVERFLOW === '1';
          assert.equal(measured.overflow, expectedOverflow,
            'Profile Privacy header overflow for ' + code + ' at ' + viewport.width);
          assert.equal(background === 'rgb(255, 255, 255)', mode === 'light');
          if (code === 'zh-Hans') await write('profile-privacy');
          const back = button(t('Back'), privacy);
          await back.focus();
          await page.keyboard.press('Enter');
          await id('main-appearance-open').waitFor();
          cases.push({ screen: 'Profile Privacy', background, ...measured, return: 'keyboard to Settings' });
          await label(t('Language')).click();
          await page.getByRole('radio', { name: languages[code], exact: true }).waitFor();
          assert.equal(await page.getByRole('radio', { name: languages[code], exact: true }).getAttribute('aria-checked'), 'true');
          cases.push({ screen: 'Language', selected: languages[code] });
          return;
        }

        if (mode === 'dark') await button(t('Back')).click();
        if (kind === 'membership-readback') {
          const catalog = id('membership-all-benefits-scroll');
          const overview = id('membership-overview-scroll');
          const registry = require('../../../src/content/accountSurfaceCopy.json');
          const registered = registry.some(document => document.key === membershipKey);
          if (managedMembership) assert.equal(registered, true);
          const tiers = [
            ['basic','Basic'], ['bronze','Bronze'], ['silver','Silver'], ['gold','Gold'],
            ['platinum','Platinum'], ['diamond','Diamond'], ['black','Black Diamond'],
          ];
          const gradients = new Set();
          const indicators = new Set();
          const measures = [];
          const back = async () => {
            const localized = button(t('Back')).filter({ visible:true });
            if (await localized.count()) await localized.last().click();
            else await button('Back').filter({ visible:true }).last().click();
          };
          await label('Basic').click();
          await overview.waitFor();
          for (const [index, [tier, name]] of tiers.entries()) {
            await id('membership-overflow').click();
            await button('Membership rules').click();
            await label(membershipComparison).waitFor();
            await page.getByText(name, { exact:true }).filter({ visible:true }).last().click();
            await overview.waitFor();
            await overview.evaluate(node => { node.scrollTop = 0; });
            await page.waitForFunction(index => {
              const pager = document.querySelector('[data-testid="membership-tier-pager"]');
              return pager.clientWidth > 0 && Math.abs(pager.scrollLeft - pager.clientWidth * index) <= 2;
            }, index);
            const card = id(tier === 'silver' ? 'wantiss-membership-glass-card' : 'wantiss-membership-glass-card-' + tier);
            const layout = await card.evaluate(node => {
              const box = node.getBoundingClientRect();
              return { width:box.width, height:box.height, x:box.x, gradient:getComputedStyle(node).backgroundImage };
            });
            assert(layout.height > 100 && layout.height < 290 && layout.x >= -1 && layout.x + layout.width <= viewport.width + 1);
            assert.match(layout.gradient, /linear-gradient/);
            gradients.add(layout.gradient);
            const indicator = await id('membership-tier-scroll-thumb').evaluate(node => getComputedStyle(node).backgroundColor);
            indicators.add(indicator);
            if (tier === 'basic') {
              const stops = await card.locator('linearGradient[id="wantiss-orbit-basic"] stop').evaluateAll(nodes =>
                nodes.map(node => node.getAttribute('stop-color').toUpperCase()));
              assert.deepEqual(stops, ['#FFFFFF','#C5A4E8',mode === 'dark' ? '#8054A0' : '#D58BC7','#FFF1D9']);
              await write('membership-basic');
            }
            const benefits = tier === 'silver' ? id('membership-all-benefits') : card.getByText('See benefits ›', { exact:true });
            await benefits.click();
            await catalog.getByText(name + ' membership', { exact:true }).waitFor();
            const tiles = catalog.locator('[data-testid^="membership-benefit-"]');
            const identifiers = await tiles.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-testid')));
            if (tier === 'basic') {
              assert.equal(identifiers.length, 0);
              await catalog.getByText(membershipStart, { exact:true }).waitFor();
            } else assert(identifiers.length > 0);
            for (const identifier of identifiers) {
              await catalog.getByTestId(identifier).click();
              await label('Redemption is unavailable.').waitFor();
              await back();
              await catalog.waitFor();
            }
            measures.push({ tier, width:layout.width, height:layout.height, indicator, benefits:identifiers.length });
            await back();
            await overview.waitFor();
          }
          assert.equal(gradients.size, tiers.length);
          assert.equal(indicators.size, tiers.length);
          await id('membership-overflow').click();
          await button('Membership rules').click();
          await label(membershipComparison).waitFor();
          await page.getByText('Silver', { exact:true }).filter({ visible:true }).last().click();
          for (const category of ['Featured','Shopping','Lifestyle','Travel']) {
            await id('membership-category-' + category).click();
            await id('membership-offer-carousel').waitFor();
          }
          cases.push({ registered, managedMembership, membershipComparison, membershipStart, comparedTiers:measures,
            offerCategories:4, verifiedCatalogDetails:measures.reduce((total, item) => total + item.benefits, 0) });
          return;
        }
        await label('Visual Sample').click();
        const privatePage = id('profile-private-scroll');
        await privatePage.waitFor();
        if (kind === 'wardrobe') {
          const registry = require('../../../src/content/accountSurfaceCopy.json');
          const registered = registry.some(document => document.key === wardrobeKey);
          if (managedWardrobe) assert.equal(registered, true);
          const labelFor = name => registered ? t(name) : name;
          const wardrobe = button('My wardrobe', privatePage);
          const sheet = id('wardrobe-source-sheet');
          const confirm = id('wardrobe-import-confirm');
          const openSource = async () => {
            await wardrobe.click();
            await sheet.waitFor();
          };
          await openSource();
          await id('wardrobe-source-album').press('Enter');
          await label(managedWardrobe ? wardrobeTitle : labelFor('Choose photos')).waitFor();
          assert.equal(await confirm.isDisabled(), true);
          const photoLabel = index => (managedWardrobe ? 'QA · Album photo {number}' : labelFor('Wardrobe photo {number}')).replace('{number}', String(index));
          const photo = button(photoLabel(1));
          const nextPhoto = button(photoLabel(2));
          await photo.press('Enter');
          await nextPhoto.press('Enter');
          const countCopy = count => labelFor('Import photos') + ' (' + count + ')';
          await confirm.getByText(countCopy(2), { exact:true }).waitFor();
          const selected = await photo.getAttribute('aria-pressed');
          await photo.press('Enter');
          await confirm.getByText(countCopy(1), { exact:true }).waitFor();
          const deselected = await photo.getAttribute('aria-pressed');
          const localizedBackAvailable = await button(t('Back')).filter({ visible:true }).count() > 0;
          if (process.env.EXPECT_WARDROBE_SELECTION === '1') {
            assert.equal(selected, 'true');
            assert.equal(deselected, 'false');
            assert.equal(localizedBackAvailable, true);
          }
          await write('wardrobe-album');
          await confirm.press('Enter');
          await privatePage.waitFor();
          await openSource();
          await id('wardrobe-source-camera').press('Enter');
          await button(labelFor('Simulate capture')).press('Enter');
          await confirm.getByText(countCopy(1), { exact:true }).waitFor();
          await button(labelFor('Retake')).waitFor();
          const back = button(localizedBackAvailable ? t('Back') : 'Back').filter({ visible:true }).last();
          await back.press('Enter');
          await privatePage.waitFor();
          await openSource();
          await button(labelFor('Cancel'), sheet).press('Enter');
          await sheet.waitFor({ state:'hidden' });
          cases.push({ selected, deselected, localizedBackAvailable, keyboardImport:true, simulatedCameraReturn:true, keyboardDismissal:true,
            catalogRegistered:registered, managedWardrobe, fallbackPhotoLabel:photoLabel(2) });
          return;
        }
        if (discussion) {
          await button('Social profile').click();
          const social = id('profile-social-stats-with-gifts');
          await social.waitFor();
          await button('Synthetic private work').click();
          const thread = id('content-discussion');
          const textbox = thread.getByRole('textbox', { name:t('Write a comment'), exact:true });
          const send = button(t('Post comment'), thread);
          await thread.getByRole('progressbar').waitFor();
          assert.equal(await send.isDisabled(), true);
          releaseDiscussion();
          const readError = thread.getByText(t('Could not load comments.'), { exact:true });
          await readError.waitFor();
          const readErrorAnnounced = await thread.getByRole('alert').filter({ hasText:t('Could not load comments.') }).count() === 1;
          assert.equal(await textbox.count(), 0);
          await button(t('Try again'), thread).press('Enter');
          await thread.getByText(sampleComment.body, { exact:true }).waitFor();
          assert.equal(await button(t('Delete comment'), thread).count(), 0);
          await textbox.fill(commentDraft);
          await send.press('Enter');
          const postError = thread.getByText(t('Could not post your comment.'), { exact:true });
          await postError.waitFor();
          const mutationErrorLiveRegion = await postError.getAttribute('aria-live');
          assert.equal(mutationErrorLiveRegion, 'polite');
          assert.equal(await textbox.inputValue(), commentDraft);
          await send.press('Enter');
          await button(t('Delete comment'), thread).waitFor();
          await thread.getByText(commentDraft, { exact:true }).waitFor();
          assert.equal(await textbox.inputValue(), '');
          assert.equal(await button(t('Delete comment'), thread).count(), 1);
          const like = button(t('Like comment'), thread).last();
          await like.press('Enter');
          await thread.getByText(t('Could not update this comment.'), { exact:true }).waitFor();
          await like.press('Enter');
          const unlike = button(t('Unlike comment'), thread);
          await unlike.waitFor();
          await unlike.press('Enter');
          await like.waitFor();
          assert.deepEqual(likeAttempts, [true,true,false]);
          assert.equal(commentAttempts.length, 2);
          assert.equal(discussionReads, 3);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
          if (process.env.EXPECT_DISCUSSION_ALERTS === '1') assert.equal(readErrorAnnounced, true);
          await write('work-discussion');
          await button('Back').filter({ visible:true }).last().press('Enter');
          await social.waitFor();
          cases.push({ loadingDisabledPost:true, readRetried:true, composerRetainedDraft:true, retryReusedCommentId:true,
            ownDeleteOnly:true, likeRetryAndUnlike:true, keyboardBack:true, readErrorAnnounced, mutationErrorLiveRegion });
          return;
        }
        if (connections) {
          await button('Social profile').click();
          const social = id('profile-social-stats-with-gifts');
          await social.waitFor();
          await social.getByRole('button', { name: new RegExp(t('Followers'), 'i') }).click();
          const list = id('member-connections');
          await list.getByRole('progressbar').first().waitFor();
          releaseFollowers();
          const failed = list.getByText(t('Could not update connections.'), { exact: true });
          await failed.waitFor();
          await button(t('Try again'), list).click();
          await button('Synthetic follower', list).waitFor();
          const tab = name => list.getByRole('tab', { name: new RegExp('^' + t(name) + '(?: |$)', 'i') });
          const followerSelected = await tab('Followers').getAttribute('aria-selected');
          const tablist = await list.getByRole('tablist').count();
          await tab('Following').click();
          await button('Synthetic followed member', list).waitFor();
          assert.equal(await button('Synthetic follower', list).count(), 0);
          const followingSelected = await tab('Following').getAttribute('aria-selected');
          await tab('Friends').click();
          await list.getByText(t('No people in this list yet.'), { exact: true }).waitFor();
          const friendsSelected = await tab('Friends').getAttribute('aria-selected');
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
          const localizedBack = button(t('Back'), list);
          const localizedBackAvailable = await localizedBack.count() === 1;
          if (process.env.EXPECT_CONNECTION_ARIA === '1') {
            assert.deepEqual([followerSelected, followingSelected, friendsSelected], ['true','true','true']);
            assert.equal(tablist, 1);
            assert.equal(localizedBackAvailable, true);
          }
          await write('connections-empty');
          if (process.env.EXPECT_CONNECTION_ARIA === '1') {
            await id('connection-notifications').click();
            await label(t('No connection notifications yet.')).waitFor();
            const backFromNotices = button(t('Back')).filter({ visible: true }).last();
            await backFromNotices.focus();
            await page.keyboard.press('Enter');
            await list.waitFor();
            assert.equal(await tab('Friends').getAttribute('aria-selected'), 'true');
          }
          await (localizedBackAvailable ? localizedBack : button('Back', list)).click();
          await social.waitFor();
          cases.push({ loading: true, retryRestoredFollowers: true, followingKeptSeparate: true, friendsEmpty: true,
            followerSelected, followingSelected, friendsSelected, tablist, localizedBackAvailable,
            notificationKeyboardReturn: process.env.EXPECT_CONNECTION_ARIA === '1' });
          return;
        }
        if (draftRecovery) {
          await button('Social profile').click();
          await id('profile-social-stats-with-gifts').waitFor();
          await label(t('Creator center')).click();
          const draftsLabel = label(t('Drafts'));
          await draftsLabel.waitFor();
          draftListRequested = true;
          await draftsLabel.click();
          await page.getByRole('progressbar').filter({ visible: true }).first().waitFor();
          assert.equal(await button(draft.caption).count(), 0);
          releaseDrafts();
    releaseFollowers();
    releaseDiscussion();
          await page.getByRole('alert').getByText(t('Could not load Work drafts.'), { exact: true }).waitFor();
          await button(t('Try again')).click();
          await button(draft.caption).click();
          const caption = page.getByRole('textbox', { name: t('Caption (optional with artwork)'), exact: true });
          await caption.waitFor();
          assert.equal(await caption.inputValue(), draft.caption);
          assert.equal(await page.getByRole('switch', { name: t('Private work'), exact: true }).isChecked(), true);
          await button('Back').filter({ visible: true }).last().click();
          await button(draft.caption).waitFor();
          cases.push({ loading: true, errorRetry: true, privateDraftRestored: true, returnedToDraftList: true });
          return;
        }
        if (gifts) {
          await button('Social profile').click();
          await id('profile-social-stats-with-gifts').waitFor();
          await label(t('Creator center')).click();
          await label(t('Gift activity')).click();
          const failed = page.getByRole('alert').getByText(t('Could not load this page.'), { exact: true });
          await failed.waitFor();
          await button(t('Try again')).click();
          await label('Synthetic received wish').waitFor();
          assert(receivedGiftReads >= 2);
          const direction = name => page.getByRole('tab', { name: t(name), exact: true });
          await direction('Granted').click();
          assert.equal(await direction('Granted').getAttribute('aria-selected'), 'true');
          await label(t('No delivered gifts in this activity yet.')).waitFor();
          await direction('Received').click();
          await label('Synthetic received wish').waitFor();
          const settings = id('gift-activity-settings');
          await settings.click();
          assert.equal(await settings.getAttribute('aria-expanded'), 'true');
          await id('gift-privacy-shortcut').click();
          const privacy = id('account-privacy-screen');
          await privacy.waitFor();
          await button(t('Back'), privacy).click();
          await settings.waitFor();
          assert.equal(await settings.getAttribute('aria-expanded'), 'true');
          cases.push({ retryRestoredGift: true, grantedEmpty: true, filtersAccessible: true, privacyReturned: true });
          return;
        }
        if (analytics) {
          await button('Social profile').click();
          await id('profile-social-stats-with-gifts').waitFor();
          await label(t('Creator center')).click();
          await label(t('Analytics')).click();
          await page.getByRole('progressbar').filter({ visible: true }).first().waitFor();
          releaseAnalytics();
          const headline = label(t('Activity by work'));
          await headline.waitFor();
          const audience = button(t('Audience'));
          await audience.click();
          assert.equal(await audience.getAttribute('aria-pressed'), 'true');
          const views = page.getByRole('checkbox', { name: new RegExp('^' + t('Views') + ' · ') });
          assert.equal(await views.getAttribute('aria-checked'), 'true');
          await views.click();
          assert.equal(await views.getAttribute('aria-checked'), 'false');
          const month = button(t('Month'));
          const periodPressed = await month.getAttribute('aria-pressed');
          const custom = button(t('Custom'));
          if (process.env.EXPECT_CREATOR_ARIA === '1') assert.equal(periodPressed, 'true');
          await custom.click();
          if (process.env.EXPECT_CREATOR_ARIA === '1') {
            assert.equal(await month.getAttribute('aria-pressed'), 'false');
            assert.equal(await custom.getAttribute('aria-pressed'), 'true');
          }
          const start = page.getByRole('textbox', { name: t('Start date'), exact: true });
          const end = page.getByRole('textbox', { name: t('End date'), exact: true });
          await start.fill('2026-11-30');
          await end.fill('2026-11-22');
          const apply = button(t('Apply dates'));
          assert.equal(await apply.isDisabled(), true);
          await page.getByRole('alert').waitFor();
          await start.fill('2026-11-20');
          await apply.click();
          const error = label(t('Could not load this activity.'));
          await error.waitFor();
          const recoveryAlert = await error.evaluate(node => Boolean(node.closest('[role=alert]')));
          if (process.env.EXPECT_CREATOR_ARIA === '1') assert.equal(recoveryAlert, true);
          await button(t('Try again')).click();
          await headline.waitFor();
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
          await write('analytics-range');
          await button(/^Synthetic published analytics work/).click();
          await label('Synthetic published analytics work').waitFor();
          await label(t('No comments yet')).waitFor();
          const localizedBack = button(t('Back')).filter({ visible: true });
          const localizedBackAvailable = await localizedBack.count() > 0;
          if (process.env.EXPECT_CREATOR_ARIA === '1') assert.equal(localizedBackAvailable, true);
          const backFromWork = (localizedBackAvailable ? localizedBack : button('Back').filter({ visible: true })).last();
          await backFromWork.focus();
          await page.keyboard.press('Enter');
          await headline.waitFor();
          assert.equal(analyticsRanges.filter(item => item.start === '2026-11-20' && item.end === '2026-11-22').length >= 2, true);
          assert(analyticsRanges.some(item => item.work === workId));
          cases.push({ loading: true, audiencePreset: true, legendToggle: true, invalidRangeGated: true,
            customRangeRecovered: true, workDiscussionReturn: true, periodPressed, recoveryAlert, localizedBackAvailable });
          return;
        }
        if (skinArchive) {
          await button('My skin type', privatePage).click();
          const archive = id('skin-archive-preview');
          const start = button('Start', archive);
          await start.waitFor();
          assert.equal(await start.isDisabled(), true);
          await archive.getByRole('checkbox').nth(0).click();
          await archive.getByRole('checkbox').nth(1).click();
          await start.click();
          await archive.getByText('Fixture beauty notebook', { exact: true }).waitFor();
          const footer = await button('AI skin scan', archive).evaluate(node => {
            const container = node.parentElement;
            const rect = container.getBoundingClientRect();
            return { height: Math.round(rect.height), bottom: Math.round(rect.bottom),
              padding: getComputedStyle(container).paddingBottom };
          });
          if (process.env.EXPECT_SKIN_BAD_INSET === '1') {
            assert(footer.height >= viewport.height, 'Expected the bad viewport-sized footer');
            await write('skin-before');
            cases.push({ managedBeautyNotebook: true, oversizedFooter: footer });
            return;
          }
          assert(footer.height < 100 && Math.abs(footer.bottom - viewport.height) <= 1, JSON.stringify(footer));
          await write('skin-after');
          const edit = button('Fixture edit details', archive).last();
          await edit.evaluate(node => node.scrollIntoView({ block: 'center' }));
          await edit.click();
          await archive.getByText('Edit my archive', { exact: true }).waitFor();
          await button('Close editor without saving', archive).click();
          await archive.getByText('Edit my archive', { exact: true }).waitFor({ state: 'hidden' });
          await button('Back', archive).click();
          await privatePage.waitFor();
          cases.push({ consentGated: true, managedBeautyNotebook: true, editorOpened: true, returnedToProfile: true, footer });
          return;
        }
        if (kind === 'sizes') {
          await button('My sizes', privatePage).click();
          const sizes = id('size-archive-preview');
          await button('AI body measurement', sizes).click();
          await button('Confirm', sizes).click();
          await sizes.getByText('Place the phone upright against a stable object, near the edge of a table.', { exact: true }).waitFor();
          await button('Got it', sizes).click();
          await sizes.getByText('Keep your full body inside the frame.', { exact: true }).waitFor();
          await button('Got it', sizes).click();
          await sizes.getByText('Check the lighting and keep the camera steady.', { exact: true }).waitFor();
          await button('Close capture', sizes).click();
          await sizes.getByText('My sizes', { exact: true }).waitFor();
          cases.push('Size Archive capture walkthrough advances numerically, then closes to archive');
          return;
        }

        await button('Social profile').click();
        await id('profile-social-stats-with-gifts').waitFor();
        assert.equal(await id('profile-create').count(), 1);
        if(photos){
          const stack=id('profile-crisp-highlights');
          await stack.waitFor();
          await stack.locator('img').nth(1).waitFor();
          await page.waitForFunction(node => Array.from(node.querySelectorAll('img')).filter(image=>image.naturalWidth===240).length>=2,
            await stack.elementHandle());
          await stack.getByText(/Synthetic comment on/).first().waitFor();
          await stack.getByText('❤️',{exact:true}).waitFor();
          const recognition=id('profile-social-stats-with-gifts');
          await recognition.getByRole('button',{name:/wishes came true/i}).waitFor();
          await recognition.getByRole('button',{name:/wishes granted/i}).waitFor();
          if(moments){
            await button(/Visual reviewer · Synthetic comment/,stack).first().click();
            const publicProfile=id('member-person-profile');
            await publicProfile.waitFor();
            if(!allowMoment){
              await publicProfile.getByText('No visible moments yet',{exact:true}).waitFor();
              assert.equal(await id('contact-moments-preview').count(),0);
              cases.push('The restricted viewer fixture exposes no video or Moment preview');
              return;
            }
            await id('contact-moments-preview').click();
            const momentsFeed=id('member-person-moments');
            await button('Play Moment video',momentsFeed).click();
            await label('Moment').waitFor();
            const video=page.locator('video');
            if(process.env.EXPECT_WEB_VIDEO_MISSING==='1'){
              await page.getByText(/WebView.*not supported|does not support/i).filter({visible:true}).first().waitFor();
              assert.equal(await video.count(),0);
              cases.push('Reproduced the unsupported WebView and missing video element in the mounted Moment viewer');
              return;
            }
            await video.waitFor();
            await page.waitForFunction(node=>node.readyState>=1&&node.videoWidth===160,await video.elementHandle());
            assert.equal(await video.evaluate(node=>node.controls&&node.playsInline),true);
            await video.evaluate(node=>node.play());
            await page.waitForFunction(node=>node.currentTime>0,await video.elementHandle());
            await write('moment-player');
            await button('Back').filter({visible:true}).last().click();
            await button('Play Moment video',momentsFeed).waitFor();
            cases.push('Synthetic video decoded, played, and closed back to the member Moments feed');
            return;
          }
          await write('photo-stack');
          const initial=(await stack.getByText(/Synthetic comment on/).first().innerText()).trim();
          const other=initial.endsWith('1')?'Synthetic photo work 2':'Synthetic photo work 1';
          await button(other,stack).evaluate(node=>node.click());
          await stack.getByText(initial,{exact:true}).waitFor({state:'detached'});
          await stack.getByText(/Synthetic comment on/).first().waitFor();
          cases.push('Two synthetic photo tiles decoded, alternate highlight changed the comment, and reaction and gift recognition rendered');
          return;
        }
        if(populated){
          await button('Synthetic private work').click();
          await id('content-discussion').getByText('No comments yet',{exact:true}).waitFor();
          await button('Make public').waitFor();
          assert.equal(await button(/React to this work/).count(),0);
          await button('Back').filter({ visible: true }).last().click();
        }else{
          await label('Nothing here yet').waitFor();
        }
        await button(/Followers/).first().click();
        await label('Followers').waitFor();
        await button('Back').filter({ visible: true }).last().click();
        await label('Creator center').click();
        await label('My works').waitFor();
        if(populated)await write('creator-center');
        await label('Drafts').click();
        await label(populated?'Synthetic unpublished draft':'No saved drafts').waitFor();
        await button('Back').filter({ visible: true }).last().click();
        await label('Analytics').click();
        await label('Nothing here yet').waitFor();
        cases.push({fixture:populated?'private Work, empty discussion and unpublished draft':'empty Works and empty drafts',
          exercised:'owner Create control, connections, Creator Center, drafts and an empty Analytics range'});
      }});
    fs.writeFileSync(path.join(out, kind + '-' + mode + '-' + code + (moments ? (allowMoment?'-visible':'-restricted') : photos ? '-photos' : populated ? '-populated' : '') + '.json'),
      JSON.stringify({ viewport, mode, locale: code, cases, rejected }, null, 2) + '\n');
    console.log(kind, mode, code, JSON.stringify(cases));
  } finally {
    releaseAnalytics();
    releaseDrafts();
    releaseFollowers();
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
