import { useWantissLanguage } from '../../lib/wantissLanguage';
import { translateMe } from './meCopy';

export function useMeCopy() {
  const { locale, t } = useWantissLanguage();
  return (label: string) => {
    const copy = translateMe(label, locale);
    return copy === label ? t(label) : copy;
  };
}
