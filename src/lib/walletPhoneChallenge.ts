import {supabase} from './supabase';
import {hasVerifiedPhone, normalizedPhone} from './verifiedPhone';

export type WalletPhoneChallenge = {factorId:string; challengeId:string; userId:string};

export async function sendWalletPhoneCode():Promise<WalletPhoneChallenge> {
  const {data:{user},error}=await supabase.auth.getUser();
  const phone=normalizedPhone(user?.phone);
  if(error||!user||!phone||!hasVerifiedPhone(user))throw new Error('Verify your Wantiss phone number first.');

  const {data:factors,error:factorError}=await supabase.auth.mfa.listFactors();
  if(factorError||!factors)throw new Error('Could not load Wallet security.');
  if(factors.phone.length>1)throw new Error('Contact Wallet support to confirm which phone can secure this Wallet.');
  let factorId=factors.phone[0]?.id;
  if(!factorId){
    const pending=factors.all.find(factor=>factor.factor_type==='phone'&&factor.status==='unverified'&&factor.friendly_name==='Wantiss Wallet');
    if(pending)factorId=pending.id;
    else {
      const result=await supabase.auth.mfa.enroll({factorType:'phone',phone,friendlyName:'Wantiss Wallet'});
      if(result.error)throw new Error('Wallet SMS verification is unavailable. Try again or contact support.');
      factorId=result.data.id;
    }
  }
  const challenge=await supabase.auth.mfa.challenge({factorId,channel:'sms'});
  if(challenge.error)throw new Error('Could not send the Wallet SMS code.');
  return {factorId,challengeId:challenge.data.id,userId:user.id};
}

export async function verifyWalletPhoneCode(challenge:WalletPhoneChallenge,code:string) {
  const {data:{user},error}=await supabase.auth.getUser();
  if(error||user?.id!==challenge.userId)throw new Error('Your Wantiss session changed.');
  const result=await supabase.auth.mfa.verify({factorId:challenge.factorId,challengeId:challenge.challengeId,code});
  if(result.error)throw new Error('The Wallet SMS code could not be verified. Try again or request a new code.');
}
