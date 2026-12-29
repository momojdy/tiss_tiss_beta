import React from 'react';
import FrenziesWorkspace from '../../features/frenzies/FrenziesWorkspace';
import type {LegacyFrenziesProps} from '../../features/frenzies/flow/legacy';
/** Compatibility entry: one workspace owns every downstream route. */
export default function FrenziesOnlinePlayersScreen({onBack}:LegacyFrenziesProps){return <FrenziesWorkspace onExit={onBack} initialRoute={{name:'players',game:'rps',mode:'demo'}}/>;}
