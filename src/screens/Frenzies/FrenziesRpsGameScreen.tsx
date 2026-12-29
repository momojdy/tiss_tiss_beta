import React from 'react';
import FrenziesWorkspace from '../../features/frenzies/FrenziesWorkspace';
import type {LegacyFrenziesProps} from '../../features/frenzies/flow/legacy';
/** Compatibility entry: one workspace owns every downstream route. */
export default function FrenziesRpsGameScreen({onBack}:LegacyFrenziesProps){return <FrenziesWorkspace onExit={onBack} initialRoute={{name:'confirm',game:'rps',mode:'demo',opponent:'Computer',stake:0}}/>;}
