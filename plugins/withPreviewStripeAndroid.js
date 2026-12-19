const { withProjectBuildGradle } = require('expo/config-plugins');
const { withBuildProperties } = require('expo-build-properties');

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
  // The Stripe bridge checks for these compile-only Issuing classes at runtime.
  // Keep R8 diagnostics for all other classes, including the payments SDK.
  config = withBuildProperties(config, {
    android: {
      extraProguardRules: [
        '-dontwarn com.stripe.android.pushProvisioning.PushProvisioningActivity$f',
        '-dontwarn com.stripe.android.pushProvisioning.PushProvisioningActivityStarter',
        '-dontwarn com.stripe.android.pushProvisioning.PushProvisioningActivityStarter$Args',
        '-dontwarn com.stripe.android.pushProvisioning.PushProvisioningActivityStarter$Error',
        '-dontwarn com.stripe.android.pushProvisioning.PushProvisioningEphemeralKeyProvider',
      ].join('\n'),
    },
  });
  return withProjectBuildGradle(config, mod => {
    const gradle = mod.modResults;
    if (gradle.language !== 'groovy') throw new Error('Review the preview Stripe rule for this Android template.');
    if (!gradle.contents.includes(rule)) gradle.contents += rule;
    return mod;
  });
};
