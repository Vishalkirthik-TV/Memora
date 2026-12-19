$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path $PSScriptRoot -Parent
$icon = New-Object System.Drawing.Bitmap 96, 96
$graphics = [System.Drawing.Graphics]::FromImage($icon)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([System.Drawing.Color]::Transparent)

$white = [System.Drawing.Brushes]::White
# Pin head and point.
$graphics.FillEllipse($white, 16, 6, 64, 64)
$points = @(
  [System.Drawing.Point]::new(25, 48),
  [System.Drawing.Point]::new(71, 48),
  [System.Drawing.Point]::new(48, 90)
)
$graphics.FillPolygon($white, $points)

# Cut the inner hole.
$graphics.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
$graphics.FillEllipse([System.Drawing.Brushes]::Transparent, 36, 26, 24, 24)
$graphics.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceOver

$icon.Save([System.IO.Path]::Combine($root, 'assets', 'notification-icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$icon.Save([System.IO.Path]::Combine($root, 'android', 'app', 'src', 'main', 'res', 'drawable', 'notification_icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)

$preview = New-Object System.Drawing.Bitmap 96, 96
$previewGraphics = [System.Drawing.Graphics]::FromImage($preview)
$previewGraphics.Clear([System.Drawing.Color]::FromArgb(255, 28, 28, 30))
$previewGraphics.DrawImage($icon, 0, 0, 96, 96)
$preview.Save('C:\Users\vkirt\AppData\Local\Temp\opencode\icon-preview.png', [System.Drawing.Imaging.ImageFormat]::Png)

$previewGraphics.Dispose(); $preview.Dispose(); $graphics.Dispose(); $icon.Dispose()
Write-Output 'Notification pin icon written.'
