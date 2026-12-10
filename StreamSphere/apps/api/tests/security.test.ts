import request from 'supertest';
import {app} from '../src/app';
describe('StreamSphere API security boundaries',()=>{
 it('exposes liveness health endpoint',async()=>{const r=await request(app).get('/api/health');expect(r.status).toBe(200);expect(r.body.status).toBe('ok');});
 it('rejects protected progress without authentication',async()=>{const r=await request(app).post('/api/playback/progress').send({contentId:'x',positionSec:10});expect(r.status).toBe(401);});
 it('validates login payload',async()=>{const r=await request(app).post('/api/auth/login').send({email:'bad',password:'x'});expect(r.status).toBe(400);});
});
