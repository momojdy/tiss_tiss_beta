import test from 'node:test';
import assert from 'node:assert/strict';
import {categoryName,searchGeneralCategories,taxonomyToken} from '../src/lib/generalCategoryModel.ts';
const department={id:'fashion',parent_id:null,name_en:"Men's fashion",name_fr:'Mode homme',name_ht:'Mòd gason',name_es:'Moda para hombres',name_zh_hans:'男装',sort_order:1,is_leaf:false,product_count:1,cover_product_id:null};
const pants={...department,id:'pants',parent_id:'fashion',is_leaf:true,name_en:"Men's pants",name_fr:'Pantalon pour homme',name_ht:'Pantalon gason',name_es:'Pantalones para hombres',name_zh_hans:'男裤'};
test('all five supported names and older response fallback',()=>{
 for(const [locale,label] of Object.entries({en:"Men's pants",fr:'Pantalon pour homme',ht:'Pantalon gason',es:'Pantalones para hombres','zh-Hans':'男裤'}))assert.equal(categoryName(pants,locale),label);
 assert.equal(categoryName({...pants,name_zh_hans:undefined},'zh-Hans'),pants.name_en);
 assert.equal(taxonomyToken(pants.id),'@taxonomy:pants');
});
test('category search is cross-language and matches translated parent paths',()=>{
 for(const q of ["Men's pants",'pantalon gason','pantalones para hombres','男裤','mod gason','男装'])assert.ok(searchGeneralCategories([department,pants],q,'en',true).some(n=>n.id==='pants'),q);
});
