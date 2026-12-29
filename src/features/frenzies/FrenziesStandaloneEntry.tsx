import React from 'react';
import FrenziesEntry from '../../screens/Frenzies/FrenziesHomeScreen';

export default function FrenziesStandaloneEntry(props: React.ComponentProps<typeof FrenziesEntry>) {
  return <FrenziesEntry {...props} />;
}
