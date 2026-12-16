export function walletRestrictionMessage(code: unknown) {
  if (code === 'wallet_under_review') return 'Outgoing Wallet payments and transfers are paused while your Wallet is under review.';
  if (code === 'wallet_blocked') return 'This Wallet is blocked. Contact Wantiss Support about your account.';
  return null;
}

export function walletTransactionError(error:unknown,fallback:string) {
  const message=typeof error==='object'&&error!==null&&'message' in error?error.message:undefined;
  const restriction = walletRestrictionMessage(message);
  if (restriction) return restriction;
  switch(message){
    case 'wallet_identity_verification_required':return 'Complete Identity verification in Wallet → Account before this transfer can go through. The 1,000 HTG limit is cumulative.';
    case 'wallet_phone_verification_required':return 'Verify the phone linked to your Wantiss account before using Wallet.';
    case 'wallet_htg_rate_unavailable':return 'The HTG exchange rate could not be confirmed. Try again later.';
    default:return error instanceof Error?error.message:fallback;
  }
}
