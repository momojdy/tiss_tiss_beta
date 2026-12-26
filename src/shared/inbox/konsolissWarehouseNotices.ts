import {supabase} from '../../lib/supabase';
import {konsolissDemoEnabled} from '../../screens/Konsoliss/konsolissPreviewScenarios';
import {isWarehousePreviewPieceId} from '../../screens/Konsoliss/warehousePreview';

export const WAREHOUSE_NOTICE='konsoliss_warehouse_status';
export const PREVIEW_WAREHOUSE_NOTICE='konsoliss_warehouse_preview_status';
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const copy={
 carrier_accepted:['Konsoliss package confirmed','Your carrier and warehouse delivery details have been verified.'],
 carrier_rejected:['Konsoliss package not confirmed','The delivery details could not be verified. Declared space has been released.'],
 received:['Package received at warehouse','Your package has been physically received and measured.'],
} as const;

export function warehouseNoticeTarget(n:{notification_type?:string|null;metadata?:Record<string,unknown>|null},previewEnabled=konsolissDemoEnabled()){
 const piece=n.metadata?.piece_id;
 if(n.notification_type===WAREHOUSE_NOTICE&&uuid(piece))return {screen:'konsoliss/package',piece};
 if(n.notification_type===PREVIEW_WAREHOUSE_NOTICE&&previewEnabled&&isWarehousePreviewPieceId(piece))return {screen:'konsoliss/preview-package',piece};
 return null;
}
export type PreviewWarehouseNotice={id:string;title:string;body:string;read:boolean;feature_name:'Konsoliss';notification_type:typeof PREVIEW_WAREHOUSE_NOTICE;destination:'konsoliss';metadata:{piece_id:string;event:string};created_at:string};

/** A separate, owner-scoped inbox. Never fetch or alter preview notices in a normal release. */
export async function loadKonsolissPreviewNotices(owner:string):Promise<PreviewWarehouseNotice[]> {
 if(!konsolissDemoEnabled())return [];
 const {data,error}=await supabase.rpc('konsoliss_warehouse_preview_notices',{p_expected_owner:owner});
 if(error||!Array.isArray(data))throw error??new Error('Warehouse notices unavailable');
 return data.flatMap((row:Record<string,unknown>)=>{
  if(!uuid(row.id)||!isWarehousePreviewPieceId(row.piece_id)||typeof row.event!=='string'||!Object.prototype.hasOwnProperty.call(copy,row.event)||typeof row.created_at!=='string'||!Number.isFinite(Date.parse(row.created_at))||typeof row.read!=='boolean')return [];
  const [title,body]=copy[row.event as keyof typeof copy];
  return [{id:row.id,title,body,read:row.read,feature_name:'Konsoliss',notification_type:PREVIEW_WAREHOUSE_NOTICE,destination:'konsoliss',metadata:{piece_id:row.piece_id,event:row.event},created_at:row.created_at}];
 });
}
export async function markKonsolissPreviewNoticeRead(owner:string,id:string|null){
 if(!konsolissDemoEnabled()||(id!==null&&!uuid(id)))throw new Error('Invalid warehouse preview notice');
 const {error}=await supabase.rpc('konsoliss_warehouse_preview_notice_read',{p_expected_owner:owner,p_notice:id});
 if(error)throw error;
}
