import 'dotenv/config';
import { app } from './app';
const port = Number(process.env.PORT || 4000);
const server = app.listen(port, () => console.log(JSON.stringify({level:'info',event:'server_started',port})));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
