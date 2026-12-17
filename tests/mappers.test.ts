import {describe,it,expect} from 'vitest'
import {blockToRow,rowToBlock,taskToRow,rowToTask,sessionToRow,rowToSession,projectToRow,rowToProject} from '../src/repositories/mappers'
describe('mappers',()=>{
 it('round-trips a block and trims seconds from time',()=>{
  const b={id:'1',title:'x',date:'2026-10-14',start:'09:00',end:'10:30',category:'Deep Work',done:false,priority:'mid' as const}
  expect(rowToBlock({...blockToRow(b),start_time:'09:00:00',end_time:'10:30:00'})).toEqual({...b,taskId:undefined})})
 it('never sends user_id from the client',()=>{
  expect('user_id' in blockToRow({id:'1',title:'x',date:'2026-10-14',start:'09:00',end:'10:00',category:'c',done:false})).toBe(false)
  expect('user_id' in taskToRow({id:'1',title:'t',status:'todo',priority:'mid',est:30})).toBe(false)})
 it('maps task est_minutes',()=>expect(rowToTask({id:'1',title:'t',status:'done',priority:'low',est_minutes:45}).est).toBe(45))
 it('maps project metadata without sending a user id',()=>{
  const project={id:'p1',name:'Project',description:'Details',color:'#7445FF',status:'active' as const,startDate:'2026-12-01',deadline:'2026-12-31',priority:'high' as const,icon:'rocket' as const}
  const row=projectToRow(project)
  expect(row).toMatchObject({start_date:'2026-12-01',deadline:'2026-12-31',priority:'high',icon:'rocket'})
  expect('user_id' in row).toBe(false)
  expect(rowToProject({...row,created_at:'2026-11-01T00:00:00.000Z',updated_at:'2026-11-02T00:00:00.000Z'})).toMatchObject(project)
 })
 it('round-trips focus session project linkage',()=>{
  const s={id:'f1',type:'focus' as const,status:'completed' as const,taskId:'t1',projectId:'p1',plannedSec:1500,actualSec:1500,startedAt:1000,endedAt:2000}
  expect(rowToSession({...sessionToRow(s),started_at:new Date(1000).toISOString(),ended_at:new Date(2000).toISOString()})).toMatchObject(s)
 })
})
