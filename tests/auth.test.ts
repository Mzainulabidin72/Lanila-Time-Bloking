import {describe,it,expect} from 'vitest'
import {inspectKey} from '../src/lib/keyCheck'
import {displayName,initials} from '../src/lib/userDisplay'
import {backupCount,mergeBackup} from '../src/lib/localBackup'
const tok=(p:object)=>`${btoa(JSON.stringify({alg:'HS256',typ:'JWT'}))}.${btoa(JSON.stringify(p)).replace(/=+$/,'')}.sig`
const NOW=new Date(2026,10,1).getTime()
describe('key check',()=>{
 it('accepts a well-formed anon key',()=>expect(inspectKey(tok({iss:'supabase',ref:'x',role:'anon',iat:1700000000,exp:2000000000}),NOW).ok).toBe(true))
 it('flags a key with no role and exp before iat (the shape of a truncated key)',()=>{const r=inspectKey(tok({iss:'supabase',ref:'x',iat:1789003176,exp:210457917}),NOW);expect(r.ok).toBe(false);expect(r.fatal).toBe(false);expect(r.problem).toMatch(/role/);expect(r.problem).toMatch(/exp/)})
 it('refuses service_role and secret keys outright',()=>{expect(inspectKey(tok({role:'service_role'}),NOW).fatal).toBe(true);expect(inspectKey('sb_secret_abc',NOW).fatal).toBe(true)})
 it('accepts publishable keys; reports garbage, empty and expired',()=>{expect(inspectKey('sb_publishable_abc',NOW).ok).toBe(true);expect(inspectKey('garbage',NOW).ok).toBe(false);expect(inspectKey(undefined,NOW).ok).toBe(false);expect(inspectKey(tok({role:'anon',iat:1,exp:1000}),NOW).problem).toMatch(/kedaluwarsa/)})
})
describe('user display',()=>{
 it('prefers full name, falls back to email prefix',()=>{expect(displayName({email:'a@b.co',user_metadata:{full_name:' Budi Santoso '}})).toBe('Budi Santoso');expect(displayName({email:'sari@b.co'})).toBe('sari');expect(displayName({})).toBe('Pengguna')})
 it('initials use at most two words',()=>{expect(initials('Budi Santoso Wijaya')).toBe('BS');expect(initials('sari')).toBe('S');expect(initials('')).toBe('?')})
})
describe('local backup merge',()=>{
 const snap=(ids:string[])=>({blocks:ids.map(id=>({id,title:id,date:'2026-10-14',start:'09:00',end:'10:00',category:'x',done:false})),tasks:[],projects:[],routines:[],sessions:[]})
 it('unions by id, keeps existing items, never removes',()=>{const old=mergeBackup(null,snap(['a','b']),1);const m=mergeBackup(old,snap(['b','c']),2);expect(m.blocks.map(b=>b.id)).toEqual(['a','b','c']);expect(backupCount(m)).toBe(3)})
 it('empty snapshot adds nothing',()=>expect(backupCount(mergeBackup(null,snap([]))) ).toBe(0))
})
