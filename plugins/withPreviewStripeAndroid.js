const { withProjectBuildGradle } = require('expo/config-plugins');

// Stripe's compile-only Issuing dependency pulls a private Google library into release lint.
// Wantiss does not provision issued cards into Google Wallet.
const rule = `
subprojects { child ->
  if (child.name == 'stripe_stripe-react-native') {
    child.configurations.configureEach { cfg ->
      cfg.exclude group: 'com.google.android.gms', module: 'play-services-tapandpay'
    }
  }
}
`;

module.exports = function withPreviewStripeAndroid(config) {
  return withProjectBuildGradle(config, mod => {
    const gradle = mod.modResults;
    if (gradle.language !== 'groovy') throw new Error('Review the preview Stripe rule for this Android template.');
    if (!gradle.contents.includes(rule)) gradle.contents += rule;
    return mod;
  });
};
