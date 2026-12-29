@echo off
cd /d "%~dp0"
node -e "const http=require('node:http');const {spawn}=require('node:child_process');const url='http://127.0.0.1:4186/terms.html?term=21#guibiao';let n=0;function check(){http.get(url,r=>{r.resume();if(r.statusCode===200)spawn('explorer.exe',[url],{detached:true,stdio:'ignore'}).unref();else process.exit(1)}).on('error',()=>{if(n===0)spawn(process.execPath,['preview.cjs','--port=4186'],{detached:true,windowsHide:true,stdio:'ignore'}).unref();if(++n>30)process.exit(1);setTimeout(check,300)})}check()"
if errorlevel 1 pause
