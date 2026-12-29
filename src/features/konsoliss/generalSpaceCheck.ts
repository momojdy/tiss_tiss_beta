// A prerequisite only. Never forward this result to the delivery or payment RPCs.
export async function checkSpace(owner:string,user:()=>Promise<string|undefined>,read:()=>Promise<{data:unknown;error:unknown}>){
 if(!owner||await user()!==owner)throw Error('Account changed');
 const {data,error}=await read();
 if(error||await user()!==owner||(data!=='book_space'&&data!=='space_booked'))throw Error('Space unavailable');
 return data as 'book_space'|'space_booked';
}
