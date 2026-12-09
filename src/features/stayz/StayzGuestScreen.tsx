import React from 'react';
import { StayzApp } from './StayzApp';
import { supabase } from '../../lib/supabase';

interface Props {
  onBack: () => void;
  initialPropertyId?: string;
  initialTab?: 'Saved';
}

export default function StayzGuestScreen({ onBack, initialPropertyId, initialTab }: Props) {
  return (
    <StayzApp
      client={supabase}
      initialPropertyId={initialPropertyId}
      initialTab={initialTab}
      onExitToWantiss={onBack}
    />
  );
}
