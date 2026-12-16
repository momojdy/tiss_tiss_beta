import React from 'react';
import { usePrezoData } from '../../../features/prezo/PrezoDataContext';
import { AddressOptions } from '../checkout/AddressOptions';
import { Button } from '../shared/Button';
import { EmptyState } from '../shared/EmptyState';
import { Sheet } from '../shared/Sheet';
import { LoadFailureState } from '../shared/StateViews';

interface AddressManagerSheetProps {
  visible: boolean;
  onClose: () => void;
  onAdd: () => void;
  onEdit?: (id: string) => void;
}

export const AddressManagerSheet = ({ visible, onClose, onAdd, onEdit }: AddressManagerSheetProps) => {
  const data = usePrezoData();
  const { addresses } = data;
  return (
    <Sheet visible={visible} onClose={onClose} title="Addresses">
      {addresses.status === 'error' ? (
        <LoadFailureState
          title="Addresses unavailable"
          message={addresses.message}
          onRetry={() => data.reload(['addresses'])}
        />
      ) : addresses.data.length ? (
        <AddressOptions addresses={addresses.data} onEdit={onEdit}/>
      ) : (
        <EmptyState
          title="No addresses available"
          message="Add an address to use at checkout."
        />
      )}
      <Button label="Add address" variant="ghost" block onPress={onAdd} style={{ marginTop: 12 }} />
    </Sheet>
  );
};

