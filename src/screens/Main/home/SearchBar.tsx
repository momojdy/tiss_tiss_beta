import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useHome } from './HomeContentContext';
import { MAGENTA } from './homeConstants';
import { useHomeSloganStyle } from '../../../lib/useHomeSloganStyle';
import { HomeSloganCarousel } from '../../../lib/HomeSloganCarousel';
import { s } from './homeStyles';
import { HomeSearchInput } from '../../../lib/HomeSearchInput';

export function SearchBar({onSearch}:{onSearch?:(query:string)=>void}={}){const{copy:h}=useHome();
  const sloganStyle=useHomeSloganStyle();
  return <HomeSearchInput copy={h} onSearch={onSearch} slogan={<HomeSloganCarousel slogans={[h.slogan_2,h.slogan_3,h.slogan_1]} sloganStyle={sloganStyle}/>}
    scan={<MaterialCommunityIcons name="line-scan" size={30} color={MAGENTA}/>}
    camera={<MaterialCommunityIcons name="camera-outline" size={25} color="rgba(136,136,142,0.635)"/>}
    barStyle={s.search} inputStyle={[s.searchInput,{fontStyle:'normal'}]} buttonStyle={s.searchBtn} buttonTextStyle={s.searchBtnText}/>;
}
