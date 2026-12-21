// The same migration and prepared SQL used by the Worker, in a disposable notebook-free database.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

export function journalDatabase(){
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/0001_journal_comments.sql',import.meta.url),'utf8'));
  return {
    close:()=>db.close(),
    prepare(sql){
      const statement=db.prepare(sql);
      return {bind:(...args)=>({
        all:()=>({results:statement.all(...args)}),
        run:()=>({meta:statement.run(...args)}),
      })};
    },
  };
}
