import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { z } from 'zod';

export const prisma = new PrismaClient();
export const app = express();
app.use(helmet());
app.use(cors({origin:process.env.WEB_ORIGIN || true}));
app.use(express.json({limit:'1mb'}));
app.use(rateLimit({windowMs:60_000,max:180,standardHeaders:true,legacyHeaders:false}));
app.use((req,res,next)=>{const id=req.header('x-request-id') || crypto.randomUUID();res.setHeader('x-request-id',id);console.log(JSON.stringify({level:'info',requestId:id,method:req.method,path:req.path}));next();});
const fail=(res:any,status:number,message:string)=>res.status(status).json({error:{message}});
const JWT_SECRET=process.env.JWT_SECRET || 'dev-only-change-me';
const PLAYBACK_SECRET=process.env.PLAYBACK_SECRET || 'dev-only-playback-secret';
type AuthReq=express.Request & {user?:{id:string;role:Role}};
function auth(req:AuthReq,res:express.Response,next:express.NextFunction){const h=req.header('authorization');if(!h?.startsWith('Bearer '))return fail(res,401,'Authentication required');try{req.user=jwt.verify(h.slice(7),JWT_SECRET) as any;next();}catch{return fail(res,401,'Invalid or expired access token');}}
function roles(...allowed:Role[]){return (req:AuthReq,res:express.Response,next:express.NextFunction)=>{if(!req.user || !allowed.includes(req.user.role))return fail(res,403,'Insufficient permissions');next();};}
const tokenFor=(u:any)=>jwt.sign({id:u.id,role:u.role},JWT_SECRET,{expiresIn:'2h'});
const docs={openapi:'3.0.0',info:{title:'StreamSphere API',version:'1.0.0'},paths:{'/api/health':{get:{summary:'Liveness'}},'/api/catalog':{get:{summary:'Browse catalog'}},'/api/playback/{contentId}/authorize':{post:{summary:'Authorize playback'}}}};
app.get('/api/health',(_req,res)=>res.json({status:'ok',service:'streamsphere-api'}));
app.get('/api/ready',async(_req,res)=>{try{await prisma.$queryRaw`SELECT 1`;res.json({status:'ready',database:'ok'});}catch{fail(res,503,'Dependency not ready');}});
app.use('/api-docs',swaggerUi.serve,swaggerUi.setup(docs));

app.post('/api/auth/login',async(req,res)=>{const parsed=z.object({email:z.string().email(),password:z.string().min(8)}).safeParse(req.body);if(!parsed.success)return fail(res,400,'Valid email and password are required');const user=await prisma.user.findUnique({where:{email:parsed.data.email.toLowerCase()}});if(!user || !(await bcrypt.compare(parsed.data.password,user.passwordHash)))return fail(res,401,'Invalid credentials');res.json({accessToken:tokenFor(user),user:{id:user.id,email:user.email,name:user.name,role:user.role}});});
app.get('/api/auth/me',auth,async(req:AuthReq,res)=>{const u=await prisma.user.findUnique({where:{id:req.user!.id},select:{id:true,email:true,name:true,role:true}});res.json(u);});

app.get('/api/catalog',async(req,res)=>{const page=Math.max(1,Number(req.query.page)||1),limit=Math.min(50,Math.max(1,Number(req.query.limit)||20));const where:any={status:'PUBLISHED'};if(req.query.genre)where.genre=String(req.query.genre);if(req.query.q)where.title={contains:String(req.query.q),mode:'insensitive'};const [items,total]=await Promise.all([prisma.content.findMany({where,skip:(page-1)*limit,take:limit,orderBy:{createdAt:'desc'}}),prisma.content.count({where})]);res.json({items,page,limit,total});});
app.get('/api/catalog/:id',async(req,res)=>{const c=await prisma.content.findUnique({where:{id:req.params.id}});if(!c || c.status!=='PUBLISHED')return fail(res,404,'Content not found');res.json(c);});
app.post('/api/catalog',auth,roles(Role.EDITOR,Role.ADMIN),async(req,res)=>{const s=z.object({title:z.string().min(2),description:z.string().min(5),genre:z.string().min(2),year:z.number().int().min(1900).max(2100),durationSec:z.number().int().positive(),posterUrl:z.string().url(),playbackUrl:z.string().url(),isPremium:z.boolean().default(true)}).safeParse(req.body);if(!s.success)return fail(res,400,'Invalid content metadata');const c=await prisma.content.create({data:{...s.data,status:'PUBLISHED'}});res.status(201).json(c);});

async function activeEntitlement(userId:string){const s=await prisma.subscription.findUnique({where:{userId}});return !!s && s.status==='ACTIVE' && s.endsAt>new Date();}
app.post('/api/playback/:contentId/authorize',auth,async(req:AuthReq,res)=>{const c=await prisma.content.findUnique({where:{id:req.params.contentId}});if(!c || c.status!=='PUBLISHED')return fail(res,404,'Content not available');if(c.isPremium && !(await activeEntitlement(req.user!.id)))return fail(res,403,'An active subscription is required');const active=await prisma.playbackSession.count({where:{userId:req.user!.id,revokedAt:null,expiresAt:{gt:new Date()}}});if(active>=3)return fail(res,429,'Concurrent device limit reached');const jti=crypto.randomUUID(),expiresAt=new Date(Date.now()+5*60_000);const session=await prisma.playbackSession.create({data:{userId:req.user!.id,contentId:c.id,tokenJti:jti,expiresAt}});const playbackToken=jwt.sign({sub:req.user!.id,contentId:c.id,jti},PLAYBACK_SECRET,{expiresIn:'5m'});res.json({playbackToken,playbackUrl:c.playbackUrl,expiresAt:session.expiresAt});});
app.post('/api/playback/validate',auth,async(req:AuthReq,res)=>{const s=z.object({playbackToken:z.string()}).safeParse(req.body);if(!s.success)return fail(res,400,'Playback token required');try{const p=jwt.verify(s.data.playbackToken,PLAYBACK_SECRET) as any;const session=await prisma.playbackSession.findUnique({where:{tokenJti:p.jti}});if(!session || session.userId!==req.user!.id || session.revokedAt || session.expiresAt<=new Date())return fail(res,401,'Playback session expired or revoked');if(!(await activeEntitlement(req.user!.id)))return fail(res,403,'Subscription is no longer active');res.json({valid:true,contentId:p.contentId});}catch{return fail(res,401,'Invalid or expired playback token');}});
app.post('/api/playback/progress',auth,async(req:AuthReq,res)=>{const s=z.object({contentId:z.string(),positionSec:z.number().int().min(0)}).safeParse(req.body);if(!s.success)return fail(res,400,'Invalid progress payload');const c=await prisma.content.findUnique({where:{id:s.data.contentId}});if(!c)return fail(res,404,'Content not found');const p=await prisma.watchProgress.upsert({where:{userId_contentId:{userId:req.user!.id,contentId:c.id}},create:{userId:req.user!.id,contentId:c.id,positionSec:Math.min(s.data.positionSec,c.durationSec)},update:{positionSec:Math.min(s.data.positionSec,c.durationSec)}});res.json(p);});
app.get('/api/progress',auth,async(req:AuthReq,res)=>res.json(await prisma.watchProgress.findMany({where:{userId:req.user!.id},include:{content:true},orderBy:{updatedAt:'desc'}})));

app.get('/api/playlists',auth,async(req:AuthReq,res)=>res.json(await prisma.playlist.findMany({where:{userId:req.user!.id},include:{items:{include:{content:true}}}})));
app.post('/api/playlists',auth,async(req:AuthReq,res)=>{const s=z.object({name:z.string().min(1).max(80)}).safeParse(req.body);if(!s.success)return fail(res,400,'Playlist name is required');res.status(201).json(await prisma.playlist.create({data:{userId:req.user!.id,name:s.data.name}}));});
app.post('/api/playlists/:id/items',auth,async(req:AuthReq,res)=>{const s=z.object({contentId:z.string()}).safeParse(req.body);if(!s.success)return fail(res,400,'Content ID required');const list=await prisma.playlist.findFirst({where:{id:req.params.id,userId:req.user!.id}});if(!list)return fail(res,404,'Playlist not found');try{res.status(201).json(await prisma.playlistItem.create({data:{playlistId:list.id,contentId:s.data.contentId}}));}catch{return fail(res,409,'Item already exists or content is invalid');}});

app.get('/api/subscriptions/me',auth,async(req:AuthReq,res)=>res.json(await prisma.subscription.findUnique({where:{userId:req.user!.id}})));
app.post('/api/subscriptions',auth,async(req:AuthReq,res)=>{const s=z.object({plan:z.enum(['Basic','Premium']),months:z.number().int().min(1).max(12).default(1)}).safeParse(req.body);if(!s.success)return fail(res,400,'Invalid subscription plan');const endsAt=new Date();endsAt.setMonth(endsAt.getMonth()+s.data.months);const sub=await prisma.subscription.upsert({where:{userId:req.user!.id},create:{userId:req.user!.id,plan:s.data.plan,endsAt,status:'ACTIVE'},update:{plan:s.data.plan,endsAt,status:'ACTIVE',startsAt:new Date()}});res.json({subscription:sub,note:'Sandbox subscription; no payment was charged'});});

app.post('/api/media/upload',auth,roles(Role.MEDIA_OPS,Role.ADMIN),async(req:AuthReq,res)=>{const s=z.object({contentId:z.string(),fileName:z.string().min(1),mimeType:z.string().startsWith('video/'),sizeBytes:z.number().int().positive(),storageKey:z.string().min(1)}).safeParse(req.body);if(!s.success)return fail(res,400,'Invalid media asset metadata');try{res.status(201).json(await prisma.mediaAsset.create({data:s.data}));}catch{return fail(res,404,'Content not found');}});
app.post('/api/media/:id/process',auth,roles(Role.MEDIA_OPS,Role.ADMIN),async(req,res)=>{const s=z.object({idempotencyKey:z.string().min(8)}).safeParse(req.body);if(!s.success)return fail(res,400,'Idempotency key required');const asset=await prisma.mediaAsset.findUnique({where:{id:req.params.id}});if(!asset)return fail(res,404,'Asset not found');const job=await prisma.processingJob.upsert({where:{idempotencyKey:s.data.idempotencyKey},create:{idempotencyKey:s.data.idempotencyKey,contentId:asset.contentId},update:{}});res.status(202).json(job);});
app.get('/api/analytics/overview',auth,roles(Role.ADMIN,Role.SUPPORT),async(_req,res)=>{const [content,users,jobs]=await Promise.all([prisma.content.count(),prisma.user.count(),prisma.processingJob.count()]);res.json({content,users,processingJobs:jobs});});
app.use((err:any,_req:any,res:any,_next:any)=>{console.error(JSON.stringify({level:'error',message:err?.message||'unknown'}));fail(res,500,'Internal server error');});
