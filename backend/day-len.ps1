<#
  Đẩy backend (Code.gs + appsscript.json) lên Google Apps Script và cập nhật Web App (giữ nguyên URL).
  Cách dùng (PowerShell, trong thư mục backend):
      .\day-len.ps1 test      # GAS bản thử  (đi với nhánh Test)
      .\day-len.ps1 chinh     # GAS bản chính (đi với nhánh main) — hỏi xác nhận
  Lần đầu: npx @google/clasp@2.4.2 login ; bật Apps Script API tại https://script.google.com/home/usersettings ;
           copy day-len.config.example.json -> day-len.config.json rồi điền scriptId + deploymentId.
  Không lưu token/mật khẩu nào trong GitHub: clasp giữ đăng nhập ở máy bạn (~/.clasprc.json).
#>
param([Parameter(Mandatory=$true)][ValidateSet('test','chinh')][string]$MoiTruong)
$ErrorActionPreference = 'Stop'
Set-Location -Path $PSScriptRoot
$clasp = @('-y','@google/clasp@2.4.2')
if (-not (Test-Path 'day-len.config.json')) { throw 'Thiếu day-len.config.json (copy từ day-len.config.example.json rồi điền).' }
$cfg = (Get-Content 'day-len.config.json' -Raw -Encoding UTF8 | ConvertFrom-Json).$MoiTruong
if (-not $cfg -or $cfg.scriptId -like 'DAN_*' -or $cfg.deploymentId -like 'DAN_*') { throw "Chưa điền scriptId/deploymentId cho '$MoiTruong' trong day-len.config.json" }

$nhanh = ''
try { $nhanh = (git rev-parse --abbrev-ref HEAD).Trim() } catch {}
if ($MoiTruong -eq 'chinh') {
  if ($nhanh -and $nhanh -ne 'main') { Write-Warning "Đang ở nhánh '$nhanh', không phải main." }
  $ok = Read-Host 'Đẩy lên GAS BẢN CHÍNH (khách thật đang dùng)? Gõ CO để tiếp tục'
  if ($ok -ne 'CO') { Write-Host 'Đã huỷ.'; exit 1 }
}

@{ scriptId = $cfg.scriptId; rootDir = '.' } | ConvertTo-Json | Set-Content -Path '.clasp.json' -Encoding ASCII
$commit = ''
try { $commit = (git rev-parse --short HEAD).Trim() } catch {}
$moTa = "v5 $MoiTruong $commit $(Get-Date -Format 'yyyy-MM-dd HH:mm')"

Write-Host "== Đẩy code lên GAS ($MoiTruong)..."
npx @clasp push -f
if ($LASTEXITCODE -ne 0) { throw 'clasp push lỗi' }
Write-Host "== Cập nhật Web App (deploymentId $($cfg.deploymentId))..."
npx @clasp deploy -i $cfg.deploymentId -d $moTa
if ($LASTEXITCODE -ne 0) { throw 'clasp deploy lỗi' }
Remove-Item '.clasp.json' -ErrorAction SilentlyContinue
Write-Host "XONG: $moTa"
Write-Host 'Kiểm tra: node ..\scripts\health-check.mjs <URL web tương ứng>'
