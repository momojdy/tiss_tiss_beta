import { CURRENCIES, Rates } from './stayzMoney';
import { readJSON, writeJSON } from './stayzStorage';

const KEY = 'stayz.rates.v1';
const TTL = 6 * 3600 * 1000;

interface Cached {
  at: number;
  rates: Rates;
}

export const fallbackRates = (): Rates => ({ USD: 1, HTG: CURRENCIES.HTG.fallback, DOP: CURRENCIES.DOP.fallback });

export const validStayzRates = (value:unknown):value is Rates => {
  if(!value||typeof value!=='object')return false;
  const rates=value as Rates;return rates.USD===1&&Number.isFinite(rates.HTG)&&rates.HTG>0&&Number.isFinite(rates.DOP)&&rates.DOP>0;
};

export const loadRates = async (): Promise<Rates> => {
  const cached = await readJSON<Cached | null>(KEY, null);
  const reusable=cached&&validStayzRates(cached.rates)?cached:null;
  if (reusable&&Number.isFinite(reusable.at)&&Date.now()-reusable.at>=0&&Date.now()-reusable.at<TTL)return reusable.rates;
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),10000);
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD',{signal:controller.signal});
    if(!res.ok)throw new Error('rates');
    const json = await res.json();
    const htg = Number(json?.rates?.HTG);
    const dop = Number(json?.rates?.DOP);
    if (!validStayzRates({USD:1,HTG:htg,DOP:dop})) throw new Error('rates');
    const rates: Rates = { USD: 1, HTG: htg, DOP: dop };
    await writeJSON(KEY, { at: Date.now(), rates });
    return rates;
  } catch {
    return reusable?.rates ?? fallbackRates();
  } finally { clearTimeout(timeout); }
};
