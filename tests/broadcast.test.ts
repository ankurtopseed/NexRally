import {describe,it,expect} from '@jest/globals';
import {broadcastScore,broadcastColumns,type BroadcastMatch} from '../lib/broadcast';
const match:BroadcastMatch={id:1,phase:'live',category_name:'Singles',round_name:'Final',table_number:1,best_of:5,participant_one:'A',participant_two:'B',score_one:null,score_two:null,board:{points:[8,6],wins:[2,1],games:[[11,7],[9,11],[11,6]],finished:false,paused:false}};
describe('broadcast display',()=>{
  it('shows actual live rally points separately from sets',()=>{expect(broadcastScore(match)).toMatchObject({active:true,points:[8,6],wins:[2,1],label:'LIVE'})});
  it('identifies a timeout without changing the score',()=>{expect(broadcastScore({...match,board:{...match.board!,paused:true}})).toMatchObject({points:[8,6],label:'TIMEOUT'})});
  it('shows set totals when a decisive set finishes',()=>{expect(broadcastScore({...match,board:{...match.board!,finished:true,wins:[3,1],points:[0,0]}})).toMatchObject({active:false,points:[3,1],label:'AWAITING RESULT'})});
  it('uses completed result scores without a board',()=>{expect(broadcastScore({...match,phase:'approved',board:null,score_one:3,score_two:2})).toMatchObject({points:[3,2],live:false})});
  it('responds to actual content width, not the overall screen',()=>{expect([320,639,640,999,1000,1440].map(broadcastColumns)).toEqual([1,1,2,2,3,3])});
});
