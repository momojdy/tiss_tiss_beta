import React from 'react';
import { StayzApp, type StayzResumeState } from './StayzApp';
import { supabase } from '../../lib/supabase';

interface Props {
  onBack: () => void;
  resumeState?:StayzResumeState;
  onOpenWallet: () => void;
  onListProperty: () => void;
}

export default function StayzGuestScreen({ onBack, onOpenWallet, onListProperty, resumeState }: Props) {
  return (
    <StayzApp
      client={supabase}
      resumeState={resumeState}
      onExitToWantiss={onBack}
      onOpenWallet={onOpenWallet}
      onListProperty={onListProperty}
    />
  );
}
