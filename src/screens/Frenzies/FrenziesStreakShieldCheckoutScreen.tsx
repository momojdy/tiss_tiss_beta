import React from 'react';
import FrenziesWorkspace from '../../features/frenzies/FrenziesWorkspace';
import type {LegacyFrenziesProps} from '../../features/frenzies/flow/legacy';
/** Compatibility entry: one workspace owns every downstream route. */
export default function FrenziesStreakShieldCheckoutScreen({onBack}:LegacyFrenziesProps){return <FrenziesWorkspace onExit={onBack} initialRoute={{name:'checkout',item:'shield'}}/>;}
