import {guideApi} from './guide-api';
import {defineConfig,loadEnv} from 'vite';
export default defineConfig(({mode})=>({plugins:[guideApi(process.env.DEEPSEEK_API_KEY || loadEnv(mode,process.cwd(),'DEEPSEEK_').DEEPSEEK_API_KEY)],build:{rollupOptions:{output:{manualChunks:{three:['three'],charts:['echarts/core','echarts/charts','echarts/components','echarts/renderers']}}}}}));
