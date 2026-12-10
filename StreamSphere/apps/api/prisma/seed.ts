import {PrismaClient,Role} from '@prisma/client';
import bcrypt from 'bcryptjs';
const p=new PrismaClient();
async function main(){
 const hash=await bcrypt.hash('Stream123!',10);
 for(const [email,name,role] of [['viewer@streamsphere.local','Demo Viewer',Role.VIEWER],['admin@streamsphere.local','Demo Admin',Role.ADMIN],['editor@streamsphere.local','Demo Editor',Role.EDITOR],['mediaops@streamsphere.local','Media Operator',Role.MEDIA_OPS],['support@streamsphere.local','Support Agent',Role.SUPPORT]] as const)
 await p.user.upsert({where:{email},update:{},create:{email,name,role,passwordHash:hash}});
 const admin=await p.user.findUnique({where:{email:'admin@streamsphere.local'}});
 const viewer=await p.user.findUnique({where:{email:'viewer@streamsphere.local'}});
 const samples=[['The Last Horizon','A crew searches the edge of a distant world.','Sci-Fi',2025,5400,'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=600','https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'],['Ocean Stories','A documentary journey beneath the waves.','Documentary',2024,3600,'https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=600','https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4'],['City of Echoes','A musician discovers a hidden story in the city.','Drama',2023,6200,'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=600','https://storage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4']] as const;
 for(const [title,description,genre,year,durationSec,posterUrl,playbackUrl] of samples) await p.content.upsert({where:{id:title.toLowerCase().replaceAll(' ','-')},update:{},create:{id:title.toLowerCase().replaceAll(' ','-'),title,description,genre,year,durationSec,posterUrl,playbackUrl,status:'PUBLISHED',isPremium:false}});
 if(viewer){const endsAt=new Date();endsAt.setDate(endsAt.getDate()+30);await p.subscription.upsert({where:{userId:viewer.id},update:{},create:{userId:viewer.id,endsAt,plan:'Premium',status:'ACTIVE'}});}
}
main().finally(()=>p.$disconnect());
