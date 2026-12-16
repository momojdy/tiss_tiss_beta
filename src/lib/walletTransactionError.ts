export function walletTransactionError(error:unknown,fallback:string) {
  const message=typeof error==='object'&&error!==null&&'message' in error?error.message:undefined;
  switch(message){
    case 'wallet_identity_verification_required':return 'Complete Identity verification in Wallet → Account before this transfer can go through. The 1,000 HTG limit is cumulative.';
    case 'wallet_phone_verification_required':return 'Verify the phone linked to your Wantiss account before using Wallet.';
    case 'wallet_htg_rate_unavailable':return 'The HTG exchange rate could not be confirmed. Try again later.';
    default:return error instanceof Error?error.message:fallback;
  }
}
