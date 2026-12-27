import {useEffect,useMemo,useRef} from 'react';
import {useWindowDimensions,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {calculatorDocument,type CalculatorProps} from './document';

export default function KonsolissCbmCalculator({t,copy,locale,onClose}:CalculatorProps){
  const frame=useRef<HTMLIFrameElement>(null);
  const {height}=useWindowDimensions(),insets=useSafeAreaInsets();
  const html=useMemo(()=>calculatorDocument(t,copy,locale),[t,copy,locale]);
  useEffect(()=>{
    function onMessage(event:MessageEvent){
      if(event.source!==frame.current?.contentWindow)return;
      if(event.data==='konsoliss-cbm-close')onClose();
      else if(typeof event.data?.link==='string'&&/^https:\/\//i.test(event.data.link))window.open(event.data.link,'_blank','noopener,noreferrer');
    }
    window.addEventListener('message',onMessage);
    return()=>window.removeEventListener('message',onMessage);
  },[onClose]);
  return <View style={{height:Math.max(170,Math.min(820,height-insets.top-insets.bottom-24)),backgroundColor:t.bg}}>
    <iframe ref={frame} title={copy['calc.heading']||'CBM calculator'} sandbox="allow-scripts" srcDoc={html} style={{height:'100%',width:'100%',border:0,backgroundColor:t.bg}}/>
  </View>;
}
