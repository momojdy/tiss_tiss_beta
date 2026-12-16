import React from 'react';
import type {AddressFeature} from '../../../shared/addresses/addressTags';
import {SavedAddressRow} from '../../../shared/addresses/SavedAddressRow';
import type {Address} from '../data/types';
import {label} from '../content';
import {useTheme} from './ui';

export function GoodiesAddressRow({address, selected, onSelect, onEdit, onOpen}:{
  address:Address; selected?:boolean; onSelect?:()=>void; onEdit?:()=>void; onOpen?:()=>void;
}) {
  const theme=useTheme();
  const features:AddressFeature[]=['general'];
  if(address.goodiesDefault)features.push('goodies');
  if(address.wishlistDefault)features.push('wishlist');
  const tagged = {
    region:[...new Set([address.city,address.department,address.postal_code,address.country].filter(Boolean))].join(', '),
    line:[address.street||address.t,address.apt].filter(Boolean).join(', '), name:address.l, contact:address.phone??'',
    features,pinned:address.pinned,
  };
  return <SavedAddressRow address={tagged} selected={selected} onSelect={onSelect} onEdit={onEdit} onOpen={onOpen}
    colors={{ink:theme.ink,muted:theme.mut,accent:theme.brd,line:theme.line,blush:theme.brt}}
    defaultAddress={!!address.def} defaultLabel={label('lbl.accountWantissDefault','Wantiss default')}
    editLabel={onEdit?label('lbl.accountEditAddress','Edit address'):undefined}
    featureLabels={{goodies:label('lbl.cms.445ce73a4a49','GOODIES')}}/>;
}
