import React from 'react';
import {SavedAddressRow} from '../../../shared/addresses/SavedAddressRow';
import {usePrezoTheme} from '../../../features/prezo/PrezoThemeContext';
import type { PrezoAddress } from '../../../types/prezo';

interface AddressOptionsProps {
  addresses: PrezoAddress[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onEdit?: (id: string) => void;
}

export const AddressOptions = ({ addresses, selectedId, onSelect, onEdit }: AddressOptionsProps) => {
  const {colors}=usePrezoTheme();
  return <>{addresses.map(address=><SavedAddressRow key={address.id}
    address={{name:address.label,region:address.region??'',line:address.line,contact:address.contact??'',pinned:address.pinned,
      features:address.features??[address.source==='prezo'?'prezo':'general']}}
    colors={{ink:colors.tx,muted:colors.mu,accent:colors.rd,line:colors.ln,blush:colors.s2}}
    defaultAddress={address.isDefault} selected={selectedId===address.id}
    onSelect={onSelect?()=>onSelect(address.id):undefined}
    onEdit={onEdit?()=>onEdit(address.id):undefined}/>)}</>;
};
