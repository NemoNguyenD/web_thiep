// Playwright: chạy dev-server (tests/dev-server.mjs, giả lập Apps Script) rồi kiểm thử trên máy tính + điện thoại
import {defineConfig,devices} from '@playwright/test';
const PORT=Number(process.env.PORT||8799);
export default defineConfig({
  testDir:'tests',testMatch:/.*\.spec\.mjs$/,
  timeout:45000,retries:process.env.CI?1:0,workers:1,
  reporter:process.env.CI?[['list'],['html',{open:'never'}]]:'list',
  use:{baseURL:`http://127.0.0.1:${PORT}`,trace:'retain-on-failure'},
  webServer:{command:'node tests/dev-server.mjs',url:`http://127.0.0.1:${PORT}/macros/s/dev/exec?health=1`,env:{PORT:String(PORT)},reuseExistingServer:false,timeout:30000},
  projects:[
    {name:'may-tinh',use:{...devices['Desktop Chrome'],viewport:{width:1440,height:900}}},
    {name:'dien-thoai',use:{...devices['Pixel 7']}}
  ]
});
