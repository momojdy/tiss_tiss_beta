import React from 'react';
import { DEFAULT_HOME_CONTENT, type HomeContent } from '../../../lib/wantissHomeContent';

export const HomeCtx=React.createContext<HomeContent>(DEFAULT_HOME_CONTENT);

export const useHome=()=>React.useContext(HomeCtx);
