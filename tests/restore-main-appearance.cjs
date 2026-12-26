const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),manifest=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_PROTECTED_SURFACES.json'),'utf8'));
const creatorWorkControls=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_CREATOR_WORK_CONTROLS.json'),'utf8'));
const workEditor=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_WORK_EDITOR.json'),'utf8'));
const workArtControls=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_WORK_ART_CONTROLS.json'),'utf8'));
const profileGallery=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_PROFILE_GALLERY.json'),'utf8'));
const workReactionEmojis=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_WORK_REACTION_EMOJIS.json'),'utf8'));
const creatorDiscussions=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_CREATOR_DISCUSSIONS.json'),'utf8'));
const creatorInsights=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_CREATOR_INSIGHTS.json'),'utf8'));
const creatorRangesAndSlide=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_CREATOR_RANGES_AND_SLIDE.json'),'utf8'));
const creatorDraftsAndPrivacy=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_CREATOR_DRAFTS_AND_PRIVACY.json'),'utf8'));
const creatorCarouselAndAnalytics=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_CREATOR_CAROUSEL_AND_ANALYTICS.json'),'utf8'));
const creatorWorkViews=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_CREATOR_WORK_VIEWS.json'),'utf8'));
const socialProfileReleaseAudit=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_SOCIAL_PROFILE_RELEASE_AUDIT.json'),'utf8'));
const savedDeliveryAddresses=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/SAVED_DELIVERY_ADDRESSES.json'),'utf8'));
const sharedBottomNavigation=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/SHARED_BOTTOM_NAVIGATION.json'),'utf8'));
const walletIdentityGate=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WALLET_IDENTITY_GATE.json'),'utf8'));
const reviewedDecember17=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC17_REVIEWED_SURFACES.json'),'utf8'));
const blob=source=>{const b=Buffer.from(source);return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');};
function reverseCorrection(file,source,section){
 const record=section?.files.find(x=>x.path===file&&x.patches);
 if(!record)return source;
 assert.equal(blob(source),record.after,'Approved correction source: '+file);
 for(const patch of [...record.patches].reverse()){
  assert.equal(source.split(patch.after).length,2,'Unique correction context: '+file);
  source=source.replace(patch.after,()=>patch.before);
 }
 assert.equal(blob(source),record.before,'Preserve the prior exact source: '+file);
 return source;
}
function reverseEdits(file,source,record,label){
 if(!record)return source;
 assert.equal(blob(source),record.after,label+': '+file);
 let bytes=Buffer.from(source);
 for(const [offset,length,previous] of [...record.reverseEdits].reverse()){
  bytes=Buffer.concat([bytes.subarray(0,offset),Buffer.from(previous),bytes.subarray(offset+length)]);
 }
 const restored=bytes.toString('utf8');
 assert.equal(blob(restored),record.before,'Preserve prior source: '+file);
 return restored;
}
function restoreRecentAccountAndWishlist(file,source){
 source=reverseEdits(file,source,reviewedDecember17.accountCopy[file],'Reviewed managed account copy');
 return reverseEdits(file,source,reviewedDecember17.wishlist[file],'Reviewed Wishlist and Wanted presentation');
}
const generalCommerceHost=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_GENERAL_COMMERCE_HOST.json'),'utf8'));
const generalShoppingPolish=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_GENERAL_SHOPPING_POLISH.json'),'utf8'));
const homeSearchEntry=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_HOME_SEARCH_ENTRY.json'),'utf8'));
const generalFavsLive=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_GENERAL_FAVS_LIVE.json'),'utf8'));
const reconciledSearchFavs=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_SEARCH_FAVS_RECONCILED.json'),'utf8'));
const recentSearchGrid=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_SEARCH_RECENT_GRID.json'),'utf8'));
const committedLiveIntegration=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_COMMITTED_LIVE_INTEGRATION.json'),'utf8'));
const liveArrivalMetadata=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_LIVE_ARRIVAL_METADATA.json'),'utf8'));
const liveEngagementIcons=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_LIVE_ENGAGEMENT_ICONS.json'),'utf8'));
const feedbackFootprints=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_SEARCH_FEEDBACK_FOOTPRINTS.json'),'utf8'));
const footprintsWorkspace=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_FOOTPRINTS_WORKSPACE.json'),'utf8'));
const certification=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_GENERAL_CERTIFICATION.json'),'utf8'));
const footprintDensity=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_FOOTPRINTS_DENSITY_FIX.json'),'utf8'));
const channelHubNavigation=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_CHANNEL_HUB_NAVIGATION.json'),'utf8'));
const footprintFeatureChannels=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_FOOTPRINTS_FEATURE_CHANNELS.json'),'utf8'));
const correctedPullRefresh=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_PULL_REFRESH_CORRECTION.json'),'utf8'));
const shopperContinuity=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_SHOPPER_CONTINUITY.json'),'utf8'));
const generalLocalization=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_GENERAL_LOCALIZATION.json'),'utf8'));
const formKeyboardAccess=require('../docs/homepage/WTX_DEC22_FORM_KEYBOARD_ACCESS.json');
function restoreLocalization(file,source){
 if(formKeyboardAccess.files[file]&&generalLocalization.files[file])source=reverseEdits(file,source,formKeyboardAccess.files[file],'Owner-authorized form keyboard access');
 return reverseEdits(file,source,generalLocalization.files[file],'Owner-authorized General localization');
}
const pullPresentation=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_PULL_PRESENTATION_FIX.json'),'utf8'));
function restorePullPresentation(file,source){return reverseEdits(file,source,pullPresentation.files[file],'Owner-authorized pull presentation correction');}
const mobileSession=require('../docs/homepage/WTX_MOBILE_SESSION.json');
const mobileStability=require('../docs/homepage/WTX_DEC21_ANDROID_STAYZ_BROWSE.json');
const favsOptionsLabel=require('../docs/homepage/WTX_DEC21_FAVS_OPTIONS_LABEL.json');
const favsOptionsRemoval=require('../docs/homepage/WTX_DEC21_FAVS_OPTIONS_REMOVAL.json');
const stationaryPullRefresh=require('../docs/homepage/WTX_DEC21_STATIONARY_PULL_REFRESH.json');
const visualSearchLocalization=require('../docs/homepage/WTX_DEC21_VISUAL_SEARCH_LOCALIZATION.json');
const directPhotoCamera=require('../docs/homepage/WTX_DEC21_DIRECT_PHOTO_CAMERA.json');
const visualScreenReview=require('../docs/homepage/WTX_DEC21_VISUAL_SCREEN_REVIEW.json');
const meFootprintsVisualCrop=require('../docs/homepage/WTX_DEC21_ME_FOOTPRINTS_VISUAL_CROP.json');
const visualInboxCompletion=require('../docs/homepage/WTX_DEC21_VISUAL_INBOX_COMPLETION.json');
const visualQuotaFootprint=require('../docs/homepage/WTX_DEC21_VISUAL_QUOTA_FOOTPRINT.json');
const chatNoticeReadSync=require('../docs/homepage/WTX_DEC21_CHAT_NOTICE_READ_SYNC.json');
const visualResultsToolbar=require('../docs/homepage/WTX_DEC21_VISUAL_RESULTS_TOOLBAR.json');
function restoreChatNoticeReadSync(file,source){
 return reverseEdits(file,source,chatNoticeReadSync.files[file],'Owner-authorized chat notice read sync');
}
const personalizedDiscovery=require('../docs/homepage/WTX_DEC21_PERSONALIZED_DISCOVERY.json');
const messageInteractions=require('../docs/homepage/WTX_DEC21_MESSAGE_INTERACTIONS.json');
const voiceChatKeyboard=require('../docs/homepage/WTX_DEC22_VOICE_CHAT_KEYBOARD.json');
const generalGroupBrowse=require('../docs/homepage/WTX_DEC24_GENERAL_GROUP_BROWSE.json');
const fitDistrictSizeEvidence=require('../docs/homepage/WTX_DEC25_FIT_DISTRICT_SIZE_EVIDENCE.json');
const fitDistrictMediaLabels=require('../docs/homepage/WTX_DEC25_FIT_DISTRICT_MEDIA_LABELS.json');
const generalQuantityPricing=require('../docs/homepage/WTX_DEC25_GENERAL_QUANTITY_PRICING.json');
const generalQuantityScope=require('../docs/homepage/WTX_DEC26_GENERAL_QUANTITY_SCOPE.json');
const generalVariantRepair=require('../docs/homepage/WTX_DEC26_GENERAL_VARIANT_REPAIR.json');
const catalogueMoqBrowse=require('../docs/homepage/WTX_DEC26_GENERAL_CATALOGUE_MOQ_BROWSE.json');
function restoreMobileSession(file,source){
 source=reverseEdits(file,source,catalogueMoqBrowse.files[file],'Owner-authorized General catalogue MOQ and Browse reliability');
 source=reverseEdits(file,source,generalVariantRepair.files[file],'Owner-authorized General quantity pricing and variant grouping');
 source=reverseEdits(file,source,generalQuantityScope.files[file],'Owner-authorized General quantity pricing scope');
 source=reverseEdits(file,source,generalQuantityPricing.files[file],'Owner-authorized General quantity pricing');
 source=reverseEdits(file,source,fitDistrictMediaLabels.files[file],'Owner-authorized Fit District supplier photo label presentation');
 source=reverseEdits(file,source,fitDistrictSizeEvidence.files[file],'Owner-authorized Fit District supplier size evidence');
 source=reverseEdits(file,source,generalGroupBrowse.files[file],'Owner-authorized live Group Buy without checkout');
 if(formKeyboardAccess.files[file]&&!generalLocalization.files[file])source=reverseEdits(file,source,formKeyboardAccess.files[file],'Owner-authorized form keyboard access');
 source=reverseEdits(file,source,voiceChatKeyboard.files[file],'Owner-authorized voice chat and keyboard');
 source=reverseEdits(file,source,messageInteractions.files[file],'Owner-authorized messaging interactions');
 source=reverseEdits(file,source,personalizedDiscovery.files[file],'Owner-authorized personalized discovery');
 source=reverseEdits(file,source,visualResultsToolbar.files[file],'Owner-authorized visual result toolbar');
 source=restoreChatNoticeReadSync(file,source);
 source=reverseEdits(file,source,visualQuotaFootprint.files[file],'Owner-authorized visual quota and footprint');
 source=reverseEdits(file,source,visualInboxCompletion.files[file],'Owner-authorized visual search and unread completion');
 source=reverseEdits(file,source,meFootprintsVisualCrop.files[file],'Owner-authorized Me icons, Footprints and crop search');
 source=reverseEdits(file,source,visualScreenReview.files[file],'Owner-authorized visual screen review');
 source=reverseEdits(file,source,directPhotoCamera.files[file],'Owner-authorized direct photo capture');
 source=reverseEdits(file,source,visualSearchLocalization.files[file],'Owner-authorized shopping tags and photo search');
 source=reverseEdits(file,source,stationaryPullRefresh.files[file],'Owner-authorized stationary pull refresh');
 source=reverseEdits(file,source,favsOptionsRemoval.files[file],'Owner-authorized complete Favs options control removal');
 source=reverseEdits(file,source,favsOptionsLabel.files[file],'Owner-authorized Favs options label removal');
 source=reverseEdits(file,source,mobileStability.files[file],'Owner-authorized Android, Browse and pull stability');
 return reverseEdits(file,source,mobileSession.files[file],'Owner-authorized shopper functional continuity (mobile sign-in)');
}
function restoreBeforePullRefresh(file,source){
 source=restoreMobileSession(file,source);
 source=restorePullPresentation(file,source);source=restoreLocalization(file,source);return reverseEdits(file,source,shopperContinuity.files[file],'Owner-authorized shopper functional continuity');}
function restoreCorrectedPullRefresh(file,source){return reverseEdits(file,restoreBeforePullRefresh(file,source),correctedPullRefresh.files[file],'Owner-authorized pull refresh correction');}
function restoreChannelHubNavigation(file,source){
 source=restoreCorrectedPullRefresh(file,source);
 source=reverseEdits(file,source,footprintFeatureChannels.files[file],'Owner-authorized Footprints feature Channels navigation');
 return reverseEdits(file,source,channelHubNavigation.files[file],'Owner-authorized channel hub navigation boundary');
}
const liveSpeed=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_DEC19_LIVE_SPEED.json'),'utf8'));
function restoreLiveSpeed(file,source){return reverseEdits(file,restoreChannelHubNavigation(file,source),liveSpeed.files[file],'Owner-authorized live read latency improvements');}
function restoreFeedbackFootprints(file,source){
 source=restoreLiveSpeed(file,source);
 source=reverseEdits(file,source,footprintDensity.files[file],'Owner-authorized compact Footprints layout');
 source=reverseEdits(file,source,certification.files[file],'Verified Footprints progressive loading');
 source=reverseEdits(file,source,footprintsWorkspace.files[file],'Owner-authorized Footprints workspace');
 return reverseEdits(file,source,feedbackFootprints.files[file],'Owner-authorized search feedback and footprints');
}
function restoreGeneralEngagement(file,source){
 source=restoreFeedbackFootprints(file,source);
 return reverseEdits(file,source,liveEngagementIcons.files[file],'Owner-authorized live engagement icons');
}
function restoreSearchRecentGrid(file,source){
 source=restoreGeneralEngagement(file,source);
 source=reverseEdits(file,source,liveArrivalMetadata.files[file],'Owner-authorized live arrivals metadata');
 source=reverseEdits(file,source,recentSearchGrid.files[file],'Owner-authorized New arrivals grid');
 return reverseEdits(file,source,committedLiveIntegration.files[file],'Pre-existing committed General live integration');
}
function restoreConsumerCopy(file,source){
 source=reverseCorrection(file,source,require('../docs/homepage/WTX_DEC26_FEATURE_ARTWORK_FIT.json'));
 source=reverseCorrection(file,source,require('../docs/homepage/WTX_DEC26_FEATURE_ARTWORK.json'));
 source=reverseCorrection(file,source,require('../docs/homepage/WTX_DEC26_HOME_LOGO_FIX.json'));
 source=restoreSearchRecentGrid(file,source);
 source=reverseEdits(file,source,reconciledSearchFavs.files[file],'Owner-authorized search and Favs integration reconciliation');
 source=reverseEdits(file,source,homeSearchEntry.verifiedFilterFlow?.[file],'Authorized search toolbar, result tabs and catalogue filters');
 source=reverseEdits(file,source,reviewedDecember17.verifiedManagedMembershipAndWardrobe[file],'Verified membership and wardrobe presentation copy');
 source=reverseEdits(file,source,generalFavsLive.verifiedHostClose[file],'Verified Favs performance host and scoped search return');
 source=reverseEdits(file,source,generalFavsLive.files[file],'Approved live General Favs integration');
 source=reverseEdits(file,source,homeSearchEntry.verifiedSearchRefinements[file],'Verified search result actions and photo library');
 source=reverseEdits(file,source,homeSearchEntry.files[file],'Founder-requested search entry');
 source=reverseEdits(file,source,homeSearchEntry.categoryHost[file],'Founder-requested categories host');
 source=reverseEdits(file,source,generalShoppingPolish.verifiedGroupedSubtotal[file],'Verified grouped review subtotal');
 source=reverseEdits(file,source,generalShoppingPolish.files[file],'Founder-requested grouped General variations');
 source=reverseEdits(file,source,generalCommerceHost.verifiedFixedCategory[file],'Reviewed route-specific category catalogue');
 source=reverseEdits(file,source,generalCommerceHost.files[file],'Founder-authorized gated General catalogue host');
 source=reverseEdits(file,source,generalCommerceHost.verifiedLiveRelatedListings[file],'Reviewed live related listings');
 source=reverseEdits(file,source,reviewedDecember17.mainInboxUnread[file],'Verified account-bound Main inbox and dock counts');
 source=reverseEdits(file,source,reviewedDecember17.creatorDraftEntry[file],'Verified Creator Drafts entry stays available during navigation');
 source=reverseEdits(file,source,reviewedDecember17.profileBackLabel[file],'Verified localized profile Back label');
 source=reverseEdits(file,source,reviewedDecember17.walletNotificationDetail[file],'Verified Wallet notification detail return');
 source=reverseEdits(file,source,reviewedDecember17.walletActivityOrigin[file],'Checked Wallet activity returns');
 if(file==='src/screens/Main/home/discovery/PreviewWalletGroupBuy.tsx'){
  // Compare the original protected UI outside the four approved FX references.
  assert.doesNotMatch(source,/\bmarket_rate\b/);
  assert.equal(source.match(/\bwantiss_rate\b/g)?.length,4);
  source=source.replace(/\bwantiss_rate\b/g,'market_rate');
 }
 source=restoreRecentAccountAndWishlist(file,source);
 source=reverseEdits(file,source,reviewedDecember17.inboxAppearance[file],'Reviewed quick menu and Wallet appearance');
 source=reverseEdits(file,source,reviewedDecember17.walletHost[file],'Reviewed Wallet navigation and account entry');
 source=reverseEdits(file,source,walletIdentityGate[file],'Approved Wallet Home and account session handling');
 source=reverseEdits(file,source,sharedBottomNavigation[file],'Approved shared bottom navigation layout');
 source=reverseEdits(file,source,reviewedDecember17.homeLocale[file],'Reviewed Home and dock localization');
 source=reverseEdits(file,source,savedDeliveryAddresses[file],'Approved shared delivery address integration');
 source=reverseEdits(file,source,reviewedDecember17.settingsAndAddressHost[file],'Reviewed Quick Menu and address return routes');
 source=reverseEdits(file,source,socialProfileReleaseAudit[file],'Approved Social Profile release audit');
 source=reverseEdits(file,source,creatorWorkViews[file],'Approved Creator artwork and private view analytics');
 source=reverseEdits(file,source,creatorCarouselAndAnalytics[file],'Approved Creator photo carousel and analytics comparison');
 source=reverseEdits(file,source,creatorDraftsAndPrivacy[file],'Approved Creator drafts and publication privacy');
 source=reverseEdits(file,source,creatorRangesAndSlide[file],'Approved Creator analytics ranges and photo slide');
 source=reverseEdits(file,source,creatorInsights[file],'Approved Creator Center activity and editing');
 source=reverseEdits(file,source,creatorDiscussions[file],'Approved Creator Center discussions and Works grid');
 source=reverseEdits(file,source,workReactionEmojis[file],'Approved Work reaction emojis');
 source=reverseEdits(file,source,profileGallery[file],'Approved profile Works gallery and Moments strip');
 source=reverseEdits(file,source,workArtControls[file],'Approved Creator Center artwork controls');
 source=reverseEdits(file,source,workEditor[file],'Approved Creator Center artwork editor');
 source=reverseEdits(file,source,reviewedDecember17.memberAchievements[file],'Reviewed Member Journey achievements');
 source=reverseEdits(file,source,creatorWorkControls[file],'Approved Creator Center Work controls');
 source=reverseEdits(file,source,reviewedDecember17.memberJourney[file],'Reviewed Member Journey tenure and payment totals');
 source=reverseEdits(file,source,reviewedDecember17.memberActivityBindings[file],'Reviewed Work metadata and account labels');
 source=reverseEdits(file,source,manifest.serverProfileActivity?.[file],'Approved Supabase profile activity wiring');
 source=reverseEdits(file,source,manifest.memberProfileActivity?.[file],'Approved profile activity wiring');
 source=reverseEdits(file,source,reviewedDecember17.memberArchivesAndPrivacy[file],'Reviewed member archives and signed-in privacy routes');
 source=reverseEdits(file,source,reviewedDecember17.compactBio[file],'Reviewed compact member biography');
 source=reverseEdits(file,source,manifest.profileComparisonPreview?.[file],'Approved profile comparison preview');
 source=reverseEdits(file,source,manifest.memberGiftActivityRefinements?.[file],'Approved profile and Gift Activity refinements');
 source=reverseEdits(file,source,manifest.goodiesWishProfile?.[file],'Approved Goodies wishlist profile source');
 source=reverseEdits(file,source,manifest.memberSignatureLandscape?.[file],'Approved landscape signature source');
 source=reverseEdits(file,source,manifest.memberAdvancedProfile?.[file],'Approved advanced member profile source');
 source=reverseEdits(file,source,manifest.memberCreatorProfile?.[file],'Approved member creator profile source');
 source=reverseEdits(file,source,reviewedDecember17.memberConnectionStack[file],'Reviewed Connections profile and nested Back');
 source=reverseEdits(file,source,manifest.wantissMemberIntegration?.[file],'Approved Wantiss member source');
 source=reverseEdits(file,source,reviewedDecember17.buyerLanguageAndQr[file],'Reviewed Buyer language bootstrap and QR callbacks');
 source=reverseEdits(file,source,reviewedDecember17.memberPrivacyAndAvatar[file],'Reviewed member privacy and avatar presentation');
 source=reverseEdits(file,source,manifest.consumerCopyCleanup?.[file],'Approved consumer copy source');
 return reverseEdits(file,source,reviewedDecember17.memberAccountEntry[file],'Reviewed member account, Buyer QR and privacy entry');
}
function restoreProtectedSurface(file,source){
 source=restoreConsumerCopy(file,source);
 source=reverseCorrection(file,source,manifest.productDetailAssetCompatibility);
 return reverseCorrection(file,source,manifest.appearanceInteractionCorrection);
}
function restoreOriginalHomeSurface(file,source){
 source=restoreProtectedSurface(file,source);
 return reverseEdits(file,source,reviewedDecember17.normalizedAccountSurfaces[file],'Reviewed Settings and account presentation');
}
function restoreMainAppearance(file,source){
 source=restoreConsumerCopy(file,source);
 const record=manifest.mainAppearanceVisualPass?.files.find(x=>x.path===file);
 if(!record)return source;
 source=reverseCorrection(file,source,manifest.productDetailAssetCompatibility);
 source=reverseCorrection(file,source,manifest.wishMasonry004I);
 source=reverseCorrection(file,source,manifest.wishAlignment004G);
 assert.equal(blob(source),record.after,'Appearance-only approved source: '+file);
 for(const patch of [...record.patches].reverse())source=source.split(patch.after).join(patch.before);
 assert.equal(blob(source),record.before,'Preserve pre-appearance source: '+file);
 return source;
}
module.exports={restoreChatNoticeReadSync,restoreMobileSession,restorePullPresentation,restoreBeforePullRefresh,restoreLocalization,restoreCorrectedPullRefresh,restoreChannelHubNavigation,restoreLiveSpeed,restoreFeedbackFootprints,restoreGeneralEngagement,restoreSearchRecentGrid,restoreMainAppearance,restoreProtectedSurface,restoreOriginalHomeSurface,restoreRecentAccountAndWishlist};
