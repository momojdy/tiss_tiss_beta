import {supabase} from '../../../lib/supabase';
import {isUuid,parseSnapshot,parsePackages,PAGE_SIZE,type KonsoApi} from './model';
async function ownerMatches(owner:string){const {data,error}=await supabase.auth.getUser();if(error||!isUuid(owner)||data.user?.id!==owner)throw Error('Account changed');}
export const konsoApi:KonsoApi={
 async snapshot(owner){await ownerMatches(owner);const {data,error}=await supabase.rpc('konsoliss_konso_snapshot');await ownerMatches(owner);if(error)throw error;return parseSnapshot(data);},
 async packages(owner,container,offset){if(!isUuid(container)||!Number.isSafeInteger(offset)||offset<0)throw Error('Invalid container');await ownerMatches(owner);const {data,error}=await supabase.rpc('konsoliss_konso_packages',{p_container:container,p_limit:PAGE_SIZE,p_offset:offset});await ownerMatches(owner);if(error)throw error;return parsePackages(data);}
};
