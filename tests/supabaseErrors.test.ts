import {describe,it,expect} from 'vitest'
import {classifySupabaseError,dataLoadError,SupabaseDataError} from '../src/lib/supabaseErrors'

describe('Supabase request error classification',()=>{
 it('distinguishes network, API-key, session, and RLS failures',()=>{
  expect(classifySupabaseError(new TypeError('Failed to fetch'))).toBe('network')
  expect(classifySupabaseError({status:401,message:'Invalid API key'})).toBe('invalid_credentials')
  expect(classifySupabaseError({status:403,message:'invalid claim: missing sub claim'})).toBe('authentication')
  expect(classifySupabaseError({code:'42501',message:'permission denied for table tb_tasks'})).toBe('permission')
 })
 it('identifies missing schema objects and keeps the failed table for recovery UI',()=>{
  expect(classifySupabaseError({code:'PGRST205',message:'table missing'})).toBe('missing_table')
  expect(classifySupabaseError({code:'PGRST204',message:'column missing'})).toBe('missing_column')
  expect(dataLoadError(new SupabaseDataError({code:'42501',message:'permission denied'},'tb_tasks'))).toEqual({kind:'permission',table:'tb_tasks'})
 })
})
