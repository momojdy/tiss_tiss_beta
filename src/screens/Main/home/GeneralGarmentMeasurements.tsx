import React from 'react';
import {ScrollView,StyleSheet,Text,View} from 'react-native';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {colors} from './discovery/PreviewPrimitives';
import {garmentColumns,type GeneralGarmentTable} from '../../../lib/generalSizeGuide';

const texts={
 en:['Garment measurements','Top measurements','Shorts measurements','Size','Supplier garment measurements in cm. Fit may vary.','length','chest','half chest','shoulder','shoulder width','sleeve','sleeve length','sleeve opening','armhole','shirt length','shorts length','waist','hip','half hip','leg opening','inseam','front rise','back rise','front rise incl. waist','back rise incl. waist','half thigh','thigh','center back length','front length','back length'],
 fr:['Mesures du vêtement','Mesures du haut','Mesures du short','Taille','Mesures du vêtement fournies en cm. La coupe peut varier.','Longueur','Poitrine','Demi-poitrine','Épaule','Largeur d’épaules','Manche','Longueur de manche','Ouverture de manche','Emmanchure','Longueur chemise','Longueur short','Tour de taille','Hanches','Demi-hanches','Ouverture jambe','Entrejambe','Fourche avant','Fourche arrière','Fourche avant avec ceinture','Fourche arrière avec ceinture','Demi-cuisse','Cuisse','Longueur milieu dos','Longueur devant','Longueur dos'],
 ht:['Mezi rad la','Mezi rad anlè a','Mezi chòt la','Gwosè','Mezi rad founisè a an cm. Fason rad la tonbe ka varye.','Longè','Pwatrin','Mwatye pwatrin','Zepòl','Lajè zepòl','Manch','Longè manch','Ouvèti manch','Anba bra','Longè chemiz','Longè chòt','Ren','Ranch','Mwatye ranch','Ouvèti janm','Ant janm','Wotè devan','Wotè dèyè','Wotè devan ak senti','Wotè dèyè ak senti','Mwatye kwis','Kwis','Longè mitan do','Longè devan','Longè do'],
 es:['Medidas de la prenda','Medidas de la parte superior','Medidas del pantalón corto','Talla','Medidas de la prenda según el proveedor, en cm. El ajuste puede variar.','Largo','Pecho','Medio pecho','Hombro','Ancho de hombros','Manga','Largo de manga','Boca de manga','Sisa','Largo camisa','Largo pantalón corto','Cintura','Cadera','Media cadera','Boca de pierna','Entrepierna','Tiro delantero','Tiro trasero','Tiro delantero con cintura','Tiro trasero con cintura','Medio muslo','Muslo','Largo centro espalda','Largo delantero','Largo trasero'],
 'zh-Hans':['服装尺寸','上衣尺寸','短裤尺寸','尺码','供应商提供的服装尺寸（厘米）。实际穿着效果可能不同。','衣长','胸围','半胸围','肩部','肩宽','袖','袖长','袖口','袖窿','上衣长度','短裤长度','腰围','臀围','半臀围','裤脚口','内长','前裆','后裆','前裆含腰','后裆含腰','半腿围','大腿围','后中长','前衣长','后衣长'],
} as const;
const evidenceNotes={
 en:['Featured garment only; other styles or promotional options may differ.','Supplier did not specify the measurement unit. Confirm before ordering.','Supplier measurement tolerance'],
 fr:['Vêtement principal uniquement ; les autres styles ou options promotionnelles peuvent différer.','Le fournisseur n’a pas précisé l’unité de mesure. Confirmez-la avant de commander.','Tolérance de mesure du fournisseur'],
 ht:['Pou rad prensipal la sèlman; lòt modèl oswa opsyon pwomosyon ka diferan.','Founisè a pa presize inite mezi a. Verifye l anvan ou kòmande.','Marge erè mezi founisè a'],
 es:['Solo la prenda principal; otros estilos u opciones promocionales pueden variar.','El proveedor no indica la unidad de medida. Confírmala antes de pedir.','Tolerancia de medición del proveedor'],
 'zh-Hans':['仅适用于主款服装；其他款式或促销选项可能不同。','供应商未注明测量单位，下单前请确认。','供应商测量误差'],
} as const;
export function GeneralGarmentMeasurements({tables,locale='en'}:{tables:readonly GeneralGarmentTable[];locale?:keyof typeof texts}){
 const {styles:s}=useCommerceTheme(styles,colors);
 const w=texts[locale]??texts.en,n=evidenceNotes[locale]??evidenceNotes.en;
 return <View style={s.body} testID="general-garment-measurements">
 {tables.map((table,i)=><View key={table.part+i} style={s.group}>
  <Text accessibilityRole="header" style={s.title}>{w[table.part==='top'?1:table.part==='shorts'?2:0]}</Text>
  <Text style={s.note}>{table.unit==='unlabelled'?n[1]:w[4]}</Text>{table.scope==='featured'?<Text style={s.note}>{n[0]}</Text>:null}{table.tolerance?<Text style={s.note}>{n[2]}: {table.tolerance} cm</Text>:null}
  <ScrollView horizontal showsHorizontalScrollIndicator>
   <View style={s.table}>
    <View style={s.row}><Text style={s.label}>{w[3]}</Text>{table.columns.map(column=><Text key={column} style={s.label}>{w[5+garmentColumns.indexOf(column)]}</Text>)}</View>
    {table.rows.map(row=><View key={row.size} style={s.row}><Text style={s.cell}>{row.size}</Text>{row.measurements.map((value,j)=><Text key={j} style={s.cell}>{value}</Text>)}</View>)}
   </View>
  </ScrollView>
 </View>)}
 </View>;
}
const styles=StyleSheet.create({body:{padding:16,gap:16,backgroundColor:colors.surface,borderTopWidth:7,borderTopColor:colors.line},group:{gap:8},title:{fontSize:16,color:colors.ink},note:{fontSize:11,color:colors.muted},table:{backgroundColor:colors.blush,borderRadius:8},row:{flexDirection:'row',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:colors.line,alignItems:'center',minHeight:42},label:{width:88,padding:8,fontSize:11,color:colors.ink},cell:{width:88,padding:8,fontSize:13,color:colors.ink}});
