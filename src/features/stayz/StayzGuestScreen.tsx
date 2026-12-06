import React from 'react';
import { StayzApp } from './StayzApp';
import { supabase } from '../../lib/supabase';

interface Props {
  onBack: () => void;
  initialPropertyId?: string;
}

export default function StayzGuestScreen({ onBack, initialPropertyId }: Props) {
  return (
    <StayzApp
      client={supabase}
      initialPropertyId={initialPropertyId}
      onExitToWantiss={onBack}
    />
  );
}
