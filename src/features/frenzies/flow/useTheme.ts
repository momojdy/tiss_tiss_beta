import {useMemo} from 'react';
import {useFeatureAppearance} from '../../../shared/appearance/useAppearance';
import {frenziesPalette} from '../../../theme/frenziesTheme';
export function useFrenziesTheme(){
  const appearance=useFeatureAppearance('frenzies');
  const colors=useMemo(()=>frenziesPalette(appearance.dark),[appearance.dark]);
  return {...appearance,colors};
}
