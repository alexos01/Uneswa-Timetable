import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv } from '../../js/lib/csv.js';
import { registerRows } from '../../js/lib/register.js';

test('reads the school list whatever order and names its columns have', ()=>{
  const { rows, errors } = registerRows(parseCsv('National ID;Surname;First name;Student No.;Status\n9901-0161;Dlamini;Nomvula;202100123;Registered\n;Nxumalo;Sipho;202100124;Graduated\n'));
  assert.deepEqual(errors, []);
  assert.deepEqual(rows, [
    { student_number:'202100123', status:'active', full_name:'Nomvula Dlamini', proof:'9901-0161' },
    { student_number:'202100124', status:'left', full_name:'Sipho Nxumalo' },
  ]);
});

test('says which lines are wrong, including numbers Excel shortened', ()=>{
  const { rows, errors } = registerRows(parseCsv('Student number,Private detail,Status\n202100123,9.90102E+12,\nabc,,\n202100124,,maybe\n202100125,12,\n202100126,,\n202100126,,\n'));
  assert.deepEqual(rows.map(r=>r.student_number), ['202100126']);
  assert.deepEqual(errors.map(e=>e.line), [2, 3, 4, 5, 7]);
  assert.match(errors[0].message, /Excel shortened/);
});

test('a file without a student number column is refused', ()=>{
  assert.equal(registerRows(parseCsv('Name,Campus\nA,B\n')).missing, 'Student number');
  assert.equal(registerRows([]).missing, 'Student number');
});
