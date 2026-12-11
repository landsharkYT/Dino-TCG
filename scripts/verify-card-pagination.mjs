import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const require = createRequire(process.cwd()+'/package.json');require('dotenv').config({quiet:true});
const { Client } = require('pg');
const original = new URL(process.env.DATABASE_URL);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(original.hostname),'local databases only');
const database = 'dinotcg_pagination_test_'+randomUUID().replaceAll('-','');
const connection = new URL(original);connection.pathname='/'+database;
const env = {...process.env,DATABASE_URL:connection.toString()};
const admin = new Client({connectionString:original.toString()});let created=false;
const run = (args) => new Promise((resolve,reject)=>{
 const child=spawn(process.execPath,args,{env,stdio:['ignore','pipe','pipe']});let output='';
 child.stdout.on('data',chunk=>output+=chunk);child.stderr.on('data',chunk=>output+=chunk);
 child.on('error',reject);child.on('exit',code=>code===0?resolve(output):reject(new Error(output.replaceAll(connection.toString(),'[test database]'))));
});
try {
 await admin.connect();await admin.query(`CREATE DATABASE "${database}"`);created=true;
 await run(['node_modules/drizzle-kit/bin.cjs','push','--force']);
 console.log(await run(['--import','tsx','scripts/verify-card-pagination.ts']));
} finally {
 if(created)await admin.query(`DROP DATABASE "${database}" WITH (FORCE)`);
 await admin.end();
}
