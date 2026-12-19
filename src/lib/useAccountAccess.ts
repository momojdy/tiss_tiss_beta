import {useWantissLanguage} from './wantissLanguage';
import {accountAccessText,guestLanguage,accessError} from './accountAccessText';

function deviceLanguage(){
 try{return guestLanguage(Intl.DateTimeFormat().resolvedOptions().locale);}
 catch{return 'en' as const;}
}
export function useAccountAccess(){
 const current=useWantissLanguage();
 const locale=current.owner?current.locale:deviceLanguage();
 return {
  locale,
  label:(source:string)=>accountAccessText(locale,source),
  failure:(message:string,fallback:string)=>accessError(locale,message,fallback),
 };
}
