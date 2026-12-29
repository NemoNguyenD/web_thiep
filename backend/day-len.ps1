<#
  Đẩy web thiệp cưới lên Google Apps Script bằng 1 lệnh (link web giữ nguyên).
  Cách dùng (PowerShell, trong thư mục backend):   .\day-len.ps1
  Các bước: kiểm tra code -> gộp file vào backend\dist -> đẩy lên -> cập nhật web app -> kiểm tra lại web.

  Lần đầu: npx @google/clasp@2.4.2 login ; bật Apps Script API tại https://script.google.com/home/usersettings ;
           copy day-len.config.example.json -> day-len.config.json, điền scriptId (deploymentId điền sau lần đẩy đầu tiên).
  Không lưu token/mật khẩu nào trong GitHub: clasp giữ đăng nhập ở máy bạn (~/.clasprc.json).
#>
$ErrorActionPreference = 'Stop'
$goc = Split-Path -Parent $PSScriptRoot
function Chay([string]$ten, [scriptblock]$lenh) {
  Write-Host "== $ten"
  & $lenh
  if ($LASTEXITCODE -ne 0) { throw "Lỗi ở bước: $ten" }
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Chưa cài Node.js (cần bản 20 trở lên): https://nodejs.org' }
$fileCfg = Join-Path $PSScriptRoot 'day-len.config.json'
if (-not (Test-Path $fileCfg)) { throw 'Thiếu day-len.config.json (copy từ day-len.config.example.json rồi điền scriptId).' }
$cfg = Get-Content $fileCfg -Raw -Encoding UTF8 | ConvertFrom-Json
if (-not $cfg.scriptId -or $cfg.scriptId -like 'DAN_*') { throw 'Chưa điền scriptId trong day-len.config.json' }
$coDeploy = $cfg.deploymentId -and ($cfg.deploymentId -notlike 'DAN_*')
$clasp = '@google/clasp@2.4.2'
$fileClasp = Join-Path $PSScriptRoot '.clasp.json'

Push-Location $goc
try {
  if (-not (Test-Path 'node_modules/esbuild')) { Chay 'Cài thư viện (chỉ lần đầu)' { npm ci } }
  Chay 'Kiểm tra cú pháp' { npm run --silent check }
  Chay 'Kiểm thử backend' { node --test --test-reporter=dot tests/backend.test.mjs }
  Chay 'Gộp file' { node scripts/build-gas.mjs }
  $ma = (Get-Content 'backend/.build-id' -Raw).Trim()

  Set-Location $PSScriptRoot
  @{ scriptId = $cfg.scriptId; rootDir = 'dist' } | ConvertTo-Json | Set-Content -Path $fileClasp -Encoding ASCII
  Chay 'Đẩy code lên Apps Script' { npx -y $clasp push -f }
  if (-not $coDeploy) {
    Write-Host ''
    Write-Host 'Code đã lên Apps Script. Lần đầu cần tạo web app bằng tay (xem docs/trien-khai.md, bước 3):' -ForegroundColor Yellow
    Write-Host '  Apps Script > Triển khai > Tùy chọn triển khai mới > Ứng dụng web > Thực thi: Tôi, Quyền truy cập: Bất kỳ ai'
    Write-Host '  rồi dán "Mã triển khai" vào deploymentId trong day-len.config.json.'
    return
  }
  Chay 'Cập nhật web app (link giữ nguyên)' { npx -y $clasp deploy -i $cfg.deploymentId -d "v6-$ma" }
  Set-Location $goc
  Chay 'Kiểm tra lại web' { node scripts/health-check.mjs "https://script.google.com/macros/s/$($cfg.deploymentId)/exec" --expect-build $ma --wait 120 }
  Write-Host "XONG: bản $ma đã chạy." -ForegroundColor Green
}
finally {
  Remove-Item $fileClasp -ErrorAction SilentlyContinue
  Pop-Location
}
