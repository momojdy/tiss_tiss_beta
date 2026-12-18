import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {Feather} from '@expo/vector-icons';
import {ADDRESS_FEATURE_TAGS, type AddressFeature} from './addressTags';

type AddressRowProps = {
  address: {region: string; line: string; name: string; contact: string; pinned?: boolean; features?: readonly AddressFeature[]};
  colors: {ink: string; muted: string; accent: string; line: string; blush: string};
  defaultLabel?: string;
  purposeLabel?: string;
  defaultAddress?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  onEdit?: () => void;
  onOpen?: () => void;
  editLabel?: string;
  testID?: string;
  editTestID?: string;
  featureLabels?: Partial<Record<AddressFeature, string>>;
};

export function SavedAddressRow({address, colors, defaultLabel='Default', purposeLabel, defaultAddress,
  selected, disabled, onSelect, onEdit, onOpen, editLabel='Edit address', testID, editTestID, featureLabels}: AddressRowProps) {
  const {region, line, name, contact, features=['general']} = address;
  const identity = [name, contact].filter(Boolean).join('  ');
  const content = <>
    {onSelect && <View style={[styles.selector, {borderColor: selected ? colors.accent : colors.muted},
      selected && {backgroundColor:colors.accent}]}>{selected && <Feather name="check" size={12} color="#FFFFFF"/>}</View>}
    <View style={styles.body}>
      {!!region && <Text style={[styles.secondary,{color:colors.muted}]}>{region}</Text>}
      <Text style={[styles.street,{color:colors.ink}]}>{line}</Text>
      {!!identity && <Text style={[styles.secondary,{color:colors.muted}]}>{identity}</Text>}
      <View style={styles.tags}>
        {defaultAddress && <Text style={[styles.badge,{backgroundColor:colors.blush,color:colors.accent}]}>{defaultLabel}</Text>}
        {address.pinned && <Text style={[styles.badge,{color:colors.muted,borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line}]}>Pinned</Text>}
        {purposeLabel && <Text style={[styles.badge,{color:colors.muted,borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line}]}>{purposeLabel}</Text>}
        {features.map(feature => {
          const {background, ink, label} = ADDRESS_FEATURE_TAGS[feature];
          return <Text key={feature} style={[styles.badge,{backgroundColor:background,color:ink}]}>{featureLabels?.[feature] ?? label}</Text>;
        })}
      </View>
    </View>
  </>;
  const action=onSelect??onOpen;
  return <View style={[styles.row,{borderBottomColor:colors.line},selected && {backgroundColor:colors.blush}]}>
    {action ? <Pressable testID={testID} accessibilityRole={onSelect?"radio":"button"} accessibilityState={{checked:onSelect?!!selected:undefined,disabled:!!disabled}} disabled={disabled}
      aria-checked={onSelect ? !!selected : undefined}
      accessibilityLabel={[line,region,identity,defaultAddress?defaultLabel:null].filter(Boolean).join(', ')}
      onPress={action} style={styles.target}>{content}
        {onOpen && <Feather name="chevron-right" size={16} color={colors.muted}/>}
      </Pressable> : <View style={styles.target}>{content}</View>}
    {onEdit && <Pressable testID={editTestID} accessibilityRole="button" accessibilityLabel={editLabel} onPress={onEdit} style={styles.edit}>
      <Feather name="edit-2" size={17} color={colors.muted}/>
    </Pressable>}
  </View>;
}

const styles = StyleSheet.create({
  row:{flexDirection:'row',alignItems:'center',paddingHorizontal:10,borderBottomWidth:StyleSheet.hairlineWidth},
  target:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:10,paddingVertical:12,minHeight:72},
  body:{flex:1,minWidth:0,gap:3}, street:{fontSize:15,lineHeight:20,fontWeight:'500'},
  secondary:{fontSize:12,lineHeight:17}, tags:{flexDirection:'row',flexWrap:'wrap',gap:5},
  badge:{fontSize:10,lineHeight:15,borderRadius:4,overflow:'hidden',paddingHorizontal:6,paddingVertical:1},
  selector:{borderRadius:9,width:18,height:18,borderWidth:StyleSheet.hairlineWidth,alignItems:'center',justifyContent:'center'},
  edit:{width:44,minHeight:44,alignItems:'center',justifyContent:'center'},
});
