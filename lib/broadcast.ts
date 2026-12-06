export type BroadcastMatch={id:number;phase:string;category_name:string;round_name:string;table_number:number|null;best_of:number;participant_one:string|null;participant_two:string|null;score_one:number|null;score_two:number|null;board:{points:number[];wins:number[];games:number[][];finished:boolean;paused:boolean}|null};

export function broadcastScore(match:BroadcastMatch){
  const live=match.phase==='live',active=live&&!!match.board&&!match.board.finished;
  const wins=match.board?.wins??[match.score_one,match.score_two];
  return {live,active,wins,points:active?match.board!.points:wins,label:match.board?.paused&&live?'TIMEOUT':match.board?.finished&&live?'AWAITING RESULT':match.phase.replace(/_/g,' ').toUpperCase()};
}

export function broadcastColumns(width:number){return width>=1000?3:width>=640?2:1;}
